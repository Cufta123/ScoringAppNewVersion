/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import LateEntryDialog, {
  typedPoints,
} from '../renderer/components/LateEntryDialog';

const heat = (heat_id, heat_name, boats, noPlacePoints, nextRace = 1) => ({
  heat_id,
  heat_name,
  boats,
  nextRace,
  noPlacePoints,
});
const question = {
  heats: [heat(1, 'Heat A1', 9, 11, 4)],
  suggested: 1,
  missedRaces: 3,
  noPlacePoints: 10,
  round: null,
  noRoom: false,
};

let onAnswer;
let onCancel;
const ask = (more = {}) =>
  render(
    <LateEntryDialog
      boat="CRO 45"
      sailor="Ana Horvat"
      question={{ ...question, ...more }}
      onAnswer={onAnswer}
      onCancel={onCancel}
    />,
  );
const add = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Add CRO 45' }));

beforeEach(() => {
  onAnswer = jest.fn();
  onCancel = jest.fn();
});

it('DNC unless something else is chosen, with its points as they will be', () => {
  ask();
  expect(screen.getByLabelText(/DNC: 11 points in each/)).toBeChecked();
  expect(
    screen.getByText(/score/, { selector: '.notice p' }),
  ).toHaveTextContent(
    'the largest heat has 10 boats, so DNF, DNS, DNC and the like score 11 points instead of 10 for every boat',
  );
  add();
  expect(onAnswer).toHaveBeenCalledWith({ heatId: 1, missed: { kind: 'DNC' } });
});

it('average points', () => {
  ask();
  fireEvent.click(screen.getByLabelText(/Average points/));
  add();
  expect(onAnswer).toHaveBeenCalledWith({
    heatId: 1,
    missed: { kind: 'RDG1' },
  });
});

it('other points: nothing is sent until they can be given', () => {
  ask();
  fireEvent.click(screen.getByLabelText(/Other points/));
  const box = screen.getByLabelText('Points in each race');
  ['', 'abc', '0', '100', '3.55', '-2'].forEach((typed) => {
    fireEvent.change(box, { target: { value: typed } });
    add();
    expect(screen.getByRole('alert')).toHaveTextContent(/from 0.1 to 99/);
  });
  expect(onAnswer).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: '3,5' } });
  expect(screen.queryByRole('alert')).toBeNull();
  add();
  expect(onAnswer).toHaveBeenCalledWith({
    heatId: 1,
    missed: { kind: 'RDG3', points: 3.5 },
  });
});

it('several heats: the suggested one, or another, and only its points', () => {
  ask({
    heats: [heat(2, 'Heat B1', 4, 6), heat(3, 'Heat C1', 5, 7)],
    suggested: 2,
    missedRaces: 0,
    noPlacePoints: 6,
    round: 1,
  });
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.queryByText(/points instead/)).toBeNull();
  const select = screen.getByLabelText(/Which heat/);
  expect([...select.options].map((option) => option.textContent)).toEqual([
    'Heat B1 (4 boats, suggested)',
    'Heat C1 (5 boats)',
  ]);
  fireEvent.change(select, { target: { value: '3' } });
  expect(screen.getByText(/instead of 6/)).toBeInTheDocument();
  add();
  expect(onAnswer).toHaveBeenCalledWith({ heatId: 3, missed: { kind: 'DNC' } });
});

it('no heat now: when she sails', () => {
  const none = { heats: [], suggested: null, round: 2, missedRaces: 2 };
  const { unmount } = ask(none);
  expect(screen.getByText('from round 3')).toBeInTheDocument();
  add();
  expect(onAnswer).toHaveBeenCalledWith({
    heatId: null,
    missed: { kind: 'DNC' },
  });
  unmount();
  ask({ ...none, noRoom: true });
  expect(screen.getByText('no heat')).toBeInTheDocument();
});

it('Escape and Cancel cancel; a click beside the dialog does nothing', () => {
  ask();
  fireEvent.mouseDown(screen.getByRole('presentation'), { button: 0 });
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent.keyDown(document.activeElement, { key: 'Escape' });
  expect(onCancel).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onAnswer).not.toHaveBeenCalled();
});

it('typed points: a comma is a point', () => {
  expect(['3,5', ' 12 ', '99', '0,1'].map(typedPoints)).toEqual([
    3.5, 12, 99, 0.1,
  ]);
  expect(['', '0', '0.0', '1.25', '100', 'x'].map(typedPoints)).toEqual(
    Array(6).fill(null),
  );
});
