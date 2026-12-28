/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from './helpers/renderWithQuery';
import SailorList from '../renderer/components/SailorList';

jest.mock(
  'react-world-flags',
  () =>
    function FlagMock() {
      return <span data-testid="flag" />;
    },
);
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
}));

const sailors = [
  {
    boat_id: 1,
    country: 'CRO',
    sail_number: '100',
    model: 'IOM',
    name: 'Ana',
    surname: 'A',
    club: 'YC',
    category: 'SENIOR',
  },
  {
    boat_id: 2,
    country: 'CRO',
    sail_number: '9',
    model: 'IOM',
    name: 'Bob',
    surname: 'B',
    club: 'YC',
    category: 'SENIOR',
  },
  {
    boat_id: 3,
    country: 'CRO',
    sail_number: '10',
    model: 'IOM',
    name: 'Cal',
    surname: 'C',
    club: 'YC',
    category: 'SENIOR',
  },
];

const sailNumbersInOrder = () =>
  screen
    .getAllByRole('row')
    .slice(1) // drop the header row
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

describe('SailorList sorting', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.electron = {
      sqlite: {
        sailorDB: {
          readAllCategories: jest.fn().mockResolvedValue([]),
        },
      },
    };
  });

  it('sorts the Sail # column numerically, not lexicographically', async () => {
    render(
      <SailorList
        sailors={sailors}
        onRemoveBoat={jest.fn()}
        onRefreshSailors={jest.fn()}
      />,
    );

    // Wait for the table to render (categories fetch resolves on mount).
    await waitFor(() => {
      expect(screen.getAllByRole('row').length).toBe(sailors.length + 1);
    });

    // The order it opens in. Lexicographic order would be 10, 100, 9 — numeric must be 9, 10, 100.
    expect(sailNumbersInOrder()).toEqual(['9', '10', '100']);

    // Toggling to descending reverses it.
    fireEvent.click(screen.getByRole('button', { name: 'Sail #' }));
    expect(sailNumbersInOrder()).toEqual(['100', '10', '9']);
    expect(
      screen.getByRole('columnheader', { name: 'Sail #' }),
    ).toHaveAttribute('aria-sort', 'descending');
  });

  it('sorts the Sailor column by surname, boats of one surname by sail', async () => {
    const [first, second, third] = sailors;
    render(
      <SailorList
        sailors={[
          { ...first, name: 'Ana', surname: 'Zorić' },
          { ...second, name: 'Zoran', surname: 'Anić' },
          { ...third, name: 'Bob', surname: 'Zorić' },
        ]}
        onRemoveBoat={jest.fn()}
        onRefreshSailors={jest.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Sailor' }));
    expect(sailNumbersInOrder()).toEqual(['9', '10', '100']);
  });
});
