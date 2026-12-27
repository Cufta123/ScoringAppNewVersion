/** @jest-environment jsdom */
/** "Find a boat" on the Entries page. */
import '@testing-library/jest-dom';
import SailorList from '../renderer/components/SailorList';
import isLookedFor, { mentions } from '../renderer/utils/findBoat';
import { fireEvent, render, screen } from './helpers/renderWithQuery';

jest.mock('react-world-flags', () => () => null);

const boat = (
  id: number,
  sail: number,
  name: string,
  surname: string,
  club = 'JK Split',
  country = 'CRO',
) => ({
  boat_id: id,
  country,
  sail_number: sail,
  model: 'IOM',
  name,
  surname,
  club,
  category: 'SENIOR',
});
const boats = [
  boat(1, 12, 'Ana', 'Šarić'),
  boat(2, 120, 'Đuro', 'Horvat', 'JK Orijent'),
  boat(3, 512, 'Marco', 'Rossi', 'YC Trieste', 'ITA'),
  boat(4, 7, 'Žan', 'Černe', 'JK Piran', 'SLO'),
  ...[21, 22, 23, 24, 25, 26].map((sail) => boat(sail, sail, 'Ivo', 'Babić')),
];

it.each([
  ['', boats.length],
  ['12', [12, 120]],
  ['07', [7]],
  ['cro 12', [12, 120]],
  ['ITA-512', [512]],
  ['cro512', []],
  ['saric', [12]],
  ['duro', [120]],
  ['ČERNE žan', [7]],
  ['ana split', [12]],
  ['trieste', [512]],
])('"%s"', (typed, found) => {
  const sails = boats
    .filter((row) => isLookedFor(row, typed))
    .map((row) => row.sail_number);
  expect(typeof found === 'number' ? sails.length : sails).toEqual(found);
});

it.each([
  ['CRO 12: Ana Šarić entered', 'saric', true],
  ['CRO 12: Ana Šarić entered', 'cro12', true],
  ['CRO 7: 3rd', 'CRO-07', true],
  ['ITA 30: DNF', 'ita 3', false],
  ['CRO 13: DNF', '3', false],
  ['CRO 13 and CRO 3', '3', true],
  ['Heat B2 scored', 'b2', true],
  ['Heat B2 scored', 'heat b', true],
  ['Round 10 heats created', 'round 1', false],
])('history line "%s", typed "%s"', (line, typed, found) => {
  expect(mentions(line, typed)).toBe(found);
});

const show = (rows: typeof boats) => {
  (window as any).electron = {
    sqlite: { sailorDB: { readAllCategories: jest.fn(async () => []) } },
  };
  render(<SailorList sailors={rows} onRemoveBoat={jest.fn()} />);
};
const box = () => screen.getByLabelText('Find a boat');
const rowsShown = () => screen.queryAllByRole('row').length - 1;

it('shows the boats that match, and all of them again', () => {
  show(boats);
  expect(rowsShown()).toBe(10);
  fireEvent.change(box(), { target: { value: 'babic' } });
  expect(rowsShown()).toBe(6);
  fireEvent.change(box(), { target: { value: '99' } });
  expect(screen.getByRole('status')).toHaveTextContent(
    'No boat here matches “99”. All 10 are still entered.',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show all boats' }));
  expect(rowsShown()).toBe(10);
});

it('is not there for a few boats', () => {
  show(boats.slice(0, 9));
  expect(screen.queryByLabelText('Find a boat')).toBeNull();
  expect(rowsShown()).toBe(9);
});
