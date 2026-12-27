/**
 * A race corrected in place (applyRaceColumnEdit) against the same race
 * entered as a sheet (scoreRace): after any run of corrections the column
 * is a finishing order a sheet can hold (places 1, 2, 2, 4, no gap, the
 * place a redressed boat kept counted), and every boat has the points that
 * sheet scores from scratch. So what a results table shows after a
 * correction is what entering the corrected finish would have given.
 */
import {
  applyRaceColumnEdit,
  holdsPlace,
  returnToOrder,
  scoreRace,
  scoreRaceColumn,
  slotOf,
  type PenaltyCode,
  type ProtestOutcome,
  type RaceCell,
  type RaceLine,
} from '../src';

const STATUSES = [
  'FINISHED',
  'FINISHED',
  'FINISHED',
  'DNF',
  'DSQ',
  'OCS',
  'ZFP',
  'T1',
  'RDG3',
  'DPI',
  'RDG1',
];
const SET_BY_COMMITTEE = new Set(['RDG1', 'RDG3', 'DPI']);
const id = (index: number) => `b${index}`;

/** What is wrong with the column, in words; null when nothing is. */
function problem(cells: RaceCell[], largest: number): string | null {
  const holders = cells
    .map((cell, index) => ({ cell, index, slot: slotOf(cell) }))
    .filter((h): h is typeof h & { slot: number } => h.slot != null)
    .sort((a, b) => a.slot - b.slot || a.index - b.index);
  // Places as a finishing order has them: 1, then one more per boat ahead.
  let expected = 1;
  for (let i = 0; i < holders.length; ) {
    let j = i;
    while (j < holders.length && holders[j].slot === holders[i].slot) j += 1;
    if (holders[i].slot !== expected) {
      return `places ${holders.map((h) => h.slot).join(', ')}`;
    }
    expected += j - i;
    i = j;
  }
  // The same race as a sheet and the committee's decisions.
  const lines: RaceLine[] = [];
  const protests: Record<string, ProtestOutcome> = {};
  const decided = (index: number, cell: RaceCell) => {
    if (cell.status === 'RDG1') protests[id(index)] = { kind: 'RDG1' };
    if (cell.status === 'RDG3' || cell.status === 'DPI') {
      protests[id(index)] = { kind: cell.status, points: cell.points };
    }
  };
  holders.forEach(({ cell, index, slot }, k) => {
    lines.push({
      boat: id(index),
      ...(k > 0 && holders[k - 1].slot === slot ? { tied: true } : {}),
      ...(['ZFP', 'SCP', 'T1'].includes(cell.status)
        ? { penalty: cell.status as PenaltyCode }
        : {}),
    });
    decided(index, cell);
  });
  cells.forEach((cell, index) => {
    if (slotOf(cell) != null) return;
    const committee = SET_BY_COMMITTEE.has(cell.status);
    lines.push({
      boat: id(index),
      code: (committee ? 'DNF' : cell.status) as 'DNF',
    });
    decided(index, cell);
  });
  const sheet = scoreRace(
    { ref: { heat: 'A1', race: 1 }, lines, protests },
    largest,
  );
  const wrong = sheet.find((result) => {
    const cell = cells[Number(result.boat.slice(1))];
    if (cell.status === 'RDG1') return false; // an average: set by the series
    return (
      result.points !== cell.points ||
      (holdsPlace(cell.status) && result.place !== cell.position)
    );
  });
  return wrong
    ? `${wrong.boat}: the sheet scores ${wrong.points} at place ${wrong.place}; shown ${JSON.stringify(cells[Number(wrong.boat.slice(1))])}`
    : null;
}

it('24,000 random corrections: always a sheet, scored as that sheet', () => {
  let seed = 11;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let n = 0; n < 3000; n += 1) {
    const boats = 2 + Math.floor(rand() * 7);
    const largest = boats + Math.floor(rand() * 3);
    // A sheet with ties at the finish, codes and penalties.
    const entered: RaceLine[] = Array.from({ length: boats }, (_v, i) => {
      const roll = rand();
      if (roll < 0.15) return { boat: id(i), code: 'DNF' as const };
      if (roll < 0.4 && i > 0) return { boat: id(i), tied: true };
      if (roll < 0.5) return { boat: id(i), penalty: 'ZFP' as const };
      return { boat: id(i) };
    });
    const lines = entered.map((line, i) =>
      line.tied && !entered.slice(0, i).some((l) => !l.code)
        ? { boat: line.boat }
        : line,
    );
    let cells = scoreRaceColumn(
      scoreRace(
        { ref: { heat: 'A1', race: 1 }, lines, protests: {} },
        largest,
      ).map((result) => ({
        position: result.place ?? 0,
        points: result.points,
        status: result.code ?? 'FINISHED',
      })),
      largest,
    );
    const steps: string[] = [];
    expect(problem(cells, largest)).toBeNull();
    for (let k = 0; k < 8; k += 1) {
      const index = Math.floor(rand() * boats);
      const status = STATUSES[Math.floor(rand() * STATUSES.length)];
      const place = 1 + Math.floor(rand() * boats);
      const points =
        status === 'RDG3' || status === 'DPI'
          ? 1 + Math.floor(rand() * 50) / 10
          : place;
      steps.push(`${id(index)} to ${status} ${points}`);
      cells = applyRaceColumnEdit(cells, {
        index,
        previousPosition: cells[index].position,
        previousStatus: cells[index].status,
        newPosition: points,
        newPoints: points,
        newStatus: status,
        maxBoats: largest,
      });
      const found = problem(cells, largest);
      // The steps that led there, for whoever reads a failure.
      expect(
        found === null ? null : `${steps.join('; ')}: ${found}`,
      ).toBeNull();
    }
  }
});

test('a boat taken out of the order by a code and put back: the race as it was', () => {
  const race = (places: number[]): RaceCell[] =>
    scoreRaceColumn(
      places.map((position) => ({
        position,
        points: position,
        status: 'FINISHED',
      })),
      places.length,
    );
  // Dead heats at the front, in the middle and at the end.
  [
    [1, 2, 3, 4, 5],
    [1, 1, 1, 4, 5],
    [1, 2, 2, 4, 4],
    [1, 1, 3, 3, 3],
  ].forEach((places) => {
    const before = race(places);
    before.forEach((cell, index) => {
      const out = applyRaceColumnEdit(before, {
        index,
        previousPosition: cell.position,
        previousStatus: 'FINISHED',
        newPosition: 6,
        newPoints: 6,
        newStatus: 'DSQ',
        maxBoats: 5,
      });
      const back = returnToOrder(out, {
        index,
        place: cell.position,
        levelWith: places.flatMap((place, i) =>
          i !== index && place === cell.position ? [i] : [],
        ),
        maxBoats: 5,
      });
      expect(back).toEqual(before);
    });
  });
});
