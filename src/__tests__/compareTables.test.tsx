/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from './helpers/renderWithQuery';
import ComparePanel from '../renderer/components/leaderboard/ComparePanel';
import FinalFleetTable from '../renderer/components/leaderboard/FinalFleetTable';
import QualifyingTable from '../renderer/components/leaderboard/QualifyingTable';
import type { CompareInfo, LeaderboardEntry } from '../renderer/types';

const boat = (id: number, name: string, raceIds: string[]) =>
  ({
    boat_id: id,
    name,
    surname: 'Test',
    country: 'CRO',
    boat_number: id,
    placement_group: 'Gold',
    races: raceIds.map(() => '3'),
    race_ids: raceIds,
    race_statuses: raceIds.map(() => 'FINISHED'),
  }) as unknown as LeaderboardEntry;

/** Ana and Ivo met in the second qualifying race and in the first final one. */
const qualifying = [
  boat(1, 'Ana', ['11', '20']),
  boat(2, 'Ivo', ['12', '20']),
  boat(3, 'Eva', ['11', '20']),
];
const final = [
  boat(1, 'Ana', ['31', '32']),
  boat(2, 'Ivo', ['31', '33']),
  boat(3, 'Eva', ['31', '32']),
];

const info = (overrides: Partial<CompareInfo> = {}): CompareInfo => ({
  boatA: qualifying[0],
  boatB: qualifying[1],
  totalA: 6,
  totalB: 6,
  tied: true,
  tieBreak: {
    winner: qualifying[1],
    rule: '',
    detail: '',
    steps: [
      {
        rule: 'RRS A8.1',
        note: 'not shown beside the scores',
        resolved: false,
        comparison: { mode: 'A8.1', scoreA: 4, scoreB: 1, position: 2 },
      },
      {
        rule: 'RRS A8.2',
        note: 'not shown beside the scores',
        resolved: true,
        comparison: { mode: 'A8.2', scoreA: 5, scoreB: 1 },
      },
    ],
  },
  routeStep: { rule: 'SHRS 5.7', note: '' },
  raceGrid: [
    { label: 'Q1', scoreA: 9, scoreB: 2, excludedA: true, excludedB: false },
    { label: 'Q2', scoreA: 5, scoreB: undefined, isBreaker: true },
  ] as unknown as CompareInfo['raceGrid'],
  sharedRacePairs: [],
  sharedQualRacePairs: [],
  sharedIds: new Set(['31']),
  sharedQualIds: new Set(['20']),
  otherTiedCount: 0,
  tiedGroupEntries: [],
  ...overrides,
});

const table = {
  editMode: false,
  compareMode: true,
  selectedBoatIds: [1, 2],
  compareInfo: info(),
  setRdg2Picker: jest.fn(),
  onCompareRowClick: jest.fn(),
  onRaceChange: jest.fn(),
  confirmRdg2: jest.fn(),
  getFlagCode: (code: string) => code,
};

const sharedHeaders = () =>
  screen
    .queryAllByRole('columnheader', { name: /shared race$/ })
    .map((header) => header.textContent);

describe('the races two compared boats sailed together', () => {
  it('are marked in the qualifying table, in its Q columns', () => {
    render(<QualifyingTable leaderboard={qualifying} {...table} />);
    expect(sharedHeaders()).toEqual(['Q2']);
  });

  it('are marked in the fleet table, in its Q and its F columns', () => {
    render(
      <FinalFleetTable
        group="Gold"
        entries={final}
        eventLeaderboard={qualifying}
        {...table}
      />,
    );
    expect(sharedHeaders()).toEqual(['Q2', 'F1']);
  });

  it('are not marked once comparing is over', () => {
    render(
      <QualifyingTable
        leaderboard={qualifying}
        {...table}
        compareMode={false}
      />,
    );
    expect(sharedHeaders()).toEqual([]);
  });
});

describe('ComparePanel: the scores that decide a tie', () => {
  const panel = () =>
    render(<ComparePanel show compareInfo={info()} selectedBoatIds={[1, 2]} />);

  it('are given under each rule, with where they were found', () => {
    const { container } = panel();
    const lines = [...container.querySelectorAll('.compare-step-detail')];
    expect(lines.map((line) => line.textContent)).toEqual([
      'Ana Test 4 vs Ivo Test 1 at sorted position 2.',
      'Ana Test 5 vs Ivo Test 1 at Q2.',
    ]);
    lines.forEach((line) => {
      expect(line.querySelector('.compare-name-winner')).toHaveTextContent(
        'Ivo Test',
      );
      expect(line.querySelector('.compare-name-loser')).toHaveTextContent(
        'Ana Test',
      );
    });
  });

  it('are in the race-by-race grid, an excluded one in brackets', () => {
    const { container } = panel();
    fireEvent.click(screen.getByText('Show race-by-race detail'));
    expect(
      [...container.querySelectorAll('.compare-grid-inner > div')].map(
        (cell) => cell.textContent,
      ),
    ).toEqual(['', 'Q1', 'Q2', 'Ana Test', '(9)', '5', 'Ivo Test', '2', '–']);
  });
});
