/** @jest-environment jsdom */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import FinishPlaceInput from '../renderer/components/scoring/FinishPlaceInput';
import { reportWarning } from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  reportWarning: jest.fn(),
}));

const type = (text: string) => {
  const field = screen.getByRole('spinbutton');
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

it('refuses a place past the last boat, and says how many there are', () => {
  const onCommit = jest.fn();
  render(<FinishPlaceInput sail={12} place={2} max={3} onCommit={onCommit} />);
  type('5');
  expect(onCommit).not.toHaveBeenCalled();
  expect(reportWarning).toHaveBeenLastCalledWith(
    'There are 3 boats in the finish order, so the place must be 1 to 3. Sail 12 stays at place 2.',
    'Place not changed',
  );
});

it('says that the only boat so far cannot have another place yet', () => {
  render(<FinishPlaceInput sail={12} place={1} max={1} onCommit={jest.fn()} />);
  type('5');
  expect(reportWarning).toHaveBeenLastCalledWith(
    'Sail 12 is the only boat in the finish order so far, so she stays at place 1. Add the others first.',
    'Place not changed',
  );
});
