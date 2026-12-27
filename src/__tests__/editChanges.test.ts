/** What the edit banner says is changed. */
import { editChanges, NO_CHANGES } from '../renderer/utils/editChanges';
import type { LeaderboardEntry } from '../renderer/types';

const row = (
  id: number,
  races: string[],
  statuses: string[] = races.map(() => 'FINISHED'),
  points: string[] = races,
) =>
  ({
    boat_id: id,
    country: 'CRO',
    boat_number: 10 + id,
    races,
    race_points: points,
    race_statuses: statuses,
  }) as LeaderboardEntry;

const saved = [
  row(1, ['1', '(3)']),
  row(2, ['2', '1']),
  row(3, ['3', '2']),
  row(4, ['4', '4.5'], ['FINISHED', 'RDG1']),
];
const changes = (draft: LeaderboardEntry[], ...edited: string[]) =>
  editChanges(saved, draft, (cell) => edited.includes(cell), 'Q');

it('names the edited boat and counts the boats that moved with her', () => {
  const draft = [
    row(1, ['5', '(3)'], ['DSQ', 'FINISHED']),
    row(2, ['1', '1']),
    row(3, ['2', '2']),
    row(4, ['3', '4.5'], ['FINISHED', 'RDG1']),
  ];
  const { cells, lines } = changes(draft, '1-0');
  expect(lines).toEqual([
    'Q1: CRO 11 from 1 to DSQ. 3 other results change with it.',
  ]);
  expect([...cells].sort()).toEqual(['1-0', '2-0', '3-0', '4-0']);
});

it('has a line for each race, penalties and level boats in words', () => {
  const draft = [
    row(1, ['1', '3']),
    row(2, ['2', '1'], ['ZFP', 'FINISHED'], ['3', '1']),
    row(3, ['3', '2'], undefined, ['3.5', '2']),
    row(4, ['3', '4.3'], ['FINISHED', 'RDG1'], ['3.5', '4.3']),
  ];
  expect(changes(draft, '2-0', '4-0').lines).toEqual([
    'Q1: CRO 12 from 2 to 2 ZFP (3), CRO 14 from 4 to 3 (3.5). 1 other result changes with it.',
    'Q2: 1 result changes with it.',
  ]);
});

it('a result put back, or only excluded now, is no change', () => {
  const draft = [
    row(1, ['(1)', '3']),
    ...saved.slice(1).map((entry) => ({ ...entry })),
  ];
  expect(changes(draft, '1-0', '1-1')).toBe(NO_CHANGES);
});
