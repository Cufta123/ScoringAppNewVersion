/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import { render, screen, fireEvent } from './helpers/renderWithQuery';
import ScoreCell from '../renderer/components/leaderboard/ScoreCell';
import { LEVEL, NOT_LEVEL } from '../renderer/utils/leaderboardEdit';
import { EditValidityProvider } from '../renderer/components/leaderboard/editValidity';

// Regression: a finishing-place cell that already shows the heat's maximum place
// (e.g. 7 of 7) must stay editable. Before the draft-input fix the field was
// fully controlled by the derived value, so clearing it snapped back and an
// appended digit clamped straight to the max — the cell looked frozen.
const renderCell = ({ race = '7', raceStatus = 'FINISHED', ...cell } = {}) => {
  const onRaceChange = jest.fn();
  const reportInvalid = jest.fn();
  const tree = (editMode) => (
    <EditValidityProvider value={reportInvalid}>
      <table>
        <tbody>
          <tr>
            <ScoreCell
              raceIndex={0}
              entry={{
                boat_id: 1,
                boat_number: 205,
                races: [race],
                race_statuses: [raceStatus],
              }}
              editMode={editMode}
              maxPosition={7}
              onRaceChange={onRaceChange}
              setRdg2Picker={jest.fn()}
              confirmRdg2={jest.fn()}
              {...cell}
            />
          </tr>
        </tbody>
      </table>
    </EditValidityProvider>
  );
  const { rerender } = render(tree(true));
  const setEditMode = (on) => rerender(tree(on));
  return { onRaceChange, reportInvalid, setEditMode };
};

describe('ScoreCell editing at the max place', () => {
  it('lets the user clear the field instead of snapping back to the max', () => {
    renderCell();
    const input = screen.getByLabelText('Race 1 value');
    expect(input).toHaveValue('7');

    fireEvent.change(input, { target: { value: '' } });
    // The field reflects the cleared draft, so the user can type a new place.
    expect(input).toHaveValue('');
  });

  it('replaces the value when the user types over the selected max', () => {
    const { onRaceChange } = renderCell();
    const input = screen.getByLabelText('Race 1 value');

    // Focus selects the contents, so typing replaces rather than appends.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '3' } });

    expect(input).toHaveValue('3');
    expect(onRaceChange).toHaveBeenLastCalledWith(1, 0, '3', 'FINISHED');
  });

  it('is a text field, so the mouse wheel and arrow keys cannot change it', () => {
    renderCell();
    expect(screen.getByLabelText('Race 1 value')).toHaveAttribute(
      'type',
      'text',
    );
  });
});

describe('ScoreCell refuses impossible input instead of correcting it', () => {
  it.each([
    ['15', /only 7 boats sailed/i],
    ['0', /best place is 1/i],
    ['-3', /whole number/i],
    ['2.5', /whole number/i],
    ['abc', /whole number/i],
  ])('place %s: shown in red, explained, not applied', (typed, reason) => {
    const { onRaceChange, reportInvalid } = renderCell({ race: '3' });
    const input = screen.getByLabelText('Race 1 value');
    fireEvent.change(input, { target: { value: typed } });
    fireEvent.blur(input);

    // The typed text stays, so the scorer sees what was wrong.
    expect(input).toHaveValue(typed);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('1–7');
    expect(onRaceChange).not.toHaveBeenCalled();
    expect(reportInvalid).toHaveBeenLastCalledWith(
      '1-0',
      expect.stringMatching(reason),
    );
    expect(reportInvalid.mock.calls.at(-1)[1]).toMatch(/^Sail 205, Q1:/);

    // Fixing it clears the error and applies the place.
    fireEvent.change(input, { target: { value: '6' } });
    expect(onRaceChange).toHaveBeenLastCalledWith(1, 0, '6', 'FINISHED');
    expect(reportInvalid).toHaveBeenLastCalledWith('1-0', null);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('protest committee points (RDG3): up to 99, one decimal, comma accepted', () => {
    const { onRaceChange } = renderCell({ raceStatus: 'RDG3', race: '5' });
    const input = screen.getByLabelText('Race 1 value');

    fireEvent.change(input, { target: { value: '4,5' } });
    expect(onRaceChange).toHaveBeenLastCalledWith(1, 0, '4.5', 'RDG3');

    onRaceChange.mockClear();
    fireEvent.change(input, { target: { value: '123' } });
    expect(onRaceChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Max 99');
  });

  // LB-3: selecting any non-RDG2 status must close this cell's open RDG2 picker,
  // otherwise clicking Apply (confirmRdg2) would silently revert the choice.
  it('closes an open RDG2 picker when a non-RDG2 status is chosen', () => {
    const setRdg2Picker = jest.fn();
    const { onRaceChange } = renderCell({
      raceStatus: 'FINISHED',
      rdg2Picker: { boatId: 1, raceIndex: 0, selectedIndices: new Set([0]) },
      setRdg2Picker,
    });

    const select = screen.getByLabelText('Race 1 status');
    fireEvent.change(select, { target: { value: 'DNS' } });

    expect(setRdg2Picker).toHaveBeenCalledWith(null);
    expect(onRaceChange).toHaveBeenCalledWith(1, 0, null, 'DNS');
  });
});

// The jury and the competitors always see the exact points of every race.
// A finish alone on its place scores its place (RRS A4); boats level at the
// finish share the points of the places they fill (RRS A7), so the place is
// not the points and the cell shows both.
describe('ScoreCell shows the exact points of a dead heat', () => {
  const readCell = (race, points, extra = {}) =>
    renderCell({
      race,
      editMode: false,
      entry: {
        boat_id: 1,
        boat_number: 101,
        races: [race],
        race_points: [points],
        race_statuses: ['FINISHED'],
      },
      ...extra,
    });

  it('prints the shared points beside the place', () => {
    readCell('2', '2.5');
    const cell = screen.getByRole('cell');
    expect(cell).toHaveTextContent('2 (2.5)');
    expect(cell).toHaveAttribute('aria-label', 'Race cell: 2 (2.5)');
    expect(cell).toHaveAttribute('title', expect.stringContaining('RRS A7'));
  });

  it('keeps the discard brackets around both', () => {
    readCell('(4)', '4.5');
    expect(screen.getByRole('cell')).toHaveTextContent('(4 (4.5))');
  });

  it('a boat alone on her place shows the place only: it is her points', () => {
    readCell('3', '3');
    const cell = screen.getByRole('cell');
    expect(cell).toHaveTextContent(/^3$/);
    expect(cell).not.toHaveAttribute('title');
  });

  it('three boats level on 2nd: 2 (3)', () => {
    readCell('2', '3');
    expect(screen.getByRole('cell')).toHaveTextContent('2 (3)');
  });

  it('a penalty in a dead heat shows its points, as every penalty does', () => {
    renderCell({
      race: '2',
      raceStatus: 'ZFP',
      editMode: false,
      entry: {
        boat_id: 1,
        races: ['2'],
        race_points: ['4.7'],
        race_statuses: ['ZFP'],
      },
    });
    expect(screen.getByRole('cell')).toHaveTextContent('ZFP 4.7');
  });

  it('never guesses: no points sent, no bracket', () => {
    renderCell({
      race: '2',
      editMode: false,
      entry: { boat_id: 1, races: ['2'], race_statuses: ['FINISHED'] },
    });
    expect(screen.getByRole('cell')).toHaveTextContent(/^2$/);
  });
});

describe('ScoreCell, from editing back to reading', () => {
  it('forgets what was typed and that it was wrong', () => {
    const { reportInvalid, setEditMode } = renderCell();
    fireEvent.change(screen.getByLabelText('Race 1 value'), {
      target: { value: '15' },
    });
    expect(reportInvalid).toHaveBeenLastCalledWith('1-0', expect.any(String));

    setEditMode(false);
    expect(reportInvalid).toHaveBeenLastCalledWith('1-0', null);
    expect(screen.getByLabelText('Race cell: 7')).toHaveTextContent('7');

    setEditMode(true);
    expect(screen.getByLabelText('Race 1 value')).toHaveValue('7');
  });

  it('shows only the code of the chosen status, the others in full', () => {
    renderCell({ race: '9', raceStatus: 'DNF' });
    const labels = [...screen.getByLabelText('Race 1 status').options].map(
      (option) => option.textContent,
    );
    expect(labels).toContain('DNF');
    expect(labels).toContain('Finish');
    expect(labels.filter((label) => label.startsWith('DSQ'))).toEqual([
      expect.stringMatching(/^DSQ .+/),
    ]);
  });
});

describe('ScoreCell: a dead heat in the code menu', () => {
  const NAME = 'Level with the boat ahead (dead heat)';
  const withPoints = (points, raceStatus = 'FINISHED') =>
    renderCell({
      race: '2',
      raceStatus,
      entry: {
        boat_id: 1,
        boat_number: 205,
        races: ['2'],
        race_points: [points],
        race_statuses: [raceStatus],
      },
    });
  const pick = (value) =>
    fireEvent.change(screen.getByLabelText('Race 1 status'), {
      target: { value },
    });

  it('is offered for a finish, not for a boat with a code', () => {
    const { onRaceChange } = withPoints('2');
    expect(screen.getByRole('option', { name: NAME })).toBeInTheDocument();
    pick(LEVEL);
    expect(onRaceChange).toHaveBeenCalledWith(1, 0, null, LEVEL);
  });

  it('is not offered beside a code', () => {
    withPoints('8', 'DNF');
    expect(screen.queryByRole('option', { name: NAME })).toBeNull();
  });

  it('shows a level boat, and Finish parts her from the others', () => {
    const { onRaceChange } = withPoints('2.5');
    expect(screen.getByLabelText('Race 1 status')).toHaveDisplayValue('Level');
    pick('FINISHED');
    expect(onRaceChange).toHaveBeenCalledWith(1, 0, null, NOT_LEVEL);
  });
});
