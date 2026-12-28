/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from './helpers/renderWithQuery';
import ComparePanel from '../renderer/components/leaderboard/ComparePanel';
import type { CompareInfo, LeaderboardEntry } from '../renderer/types';

const boat = (id: number, name: string) =>
  ({
    boat_id: id,
    name,
    surname: 'Test',
    races: [],
  }) as unknown as LeaderboardEntry;

const info = (overrides: Partial<CompareInfo>): CompareInfo => ({
  boatA: boat(1, 'Ana'),
  boatB: boat(2, 'Ivo'),
  totalA: 10,
  totalB: 10,
  tied: true,
  tieBreak: {
    steps: [
      {
        rule: 'RRS A8.1, SHRS 5.7(ii)(1)-(2)',
        note: 'In the races they sailed in the same heat: no difference.',
        resolved: false,
      },
      {
        rule: 'SHRS 5.7(ii)(3)',
        note: 'No rule separates these two directly, but other boats are tied with them.',
        resolved: true,
      },
    ],
    winner: boat(1, 'Ana'),
    rule: 'SHRS 5.7(ii)',
    detail: '',
  },
  routeStep: { rule: 'SHRS 5.7(ii)', note: 'Several heats.' },
  raceGrid: [],
  sharedRacePairs: [],
  sharedQualRacePairs: [],
  sharedIds: new Set(),
  sharedQualIds: new Set(),
  otherTiedCount: 1,
  tiedGroupEntries: [],
  ...overrides,
});

describe('ComparePanel: the rule steps', () => {
  it('shows an SHRS step when the route comes on its own (5.7(ii)(3))', () => {
    render(
      <ComparePanel show compareInfo={info({})} selectedBoatIds={[1, 2]} />,
    );
    expect(
      screen.getByText(/other boats are tied with them/),
    ).toBeInTheDocument();
    expect(screen.getByText('Several heats.')).toBeInTheDocument();
  });

  it('gives the lead in tenths, as the totals are', () => {
    render(
      <ComparePanel
        show
        compareInfo={info({
          totalA: 12.3,
          totalB: 10.1,
          tied: false,
          tieBreak: null,
        })}
        selectedBoatIds={[1, 2]}
      />,
    );
    expect(screen.getByText('2.2 pts')).toBeInTheDocument();
  });

  it.each([
    [1, '1 other boat also has 10 pts.'],
    [2, '2 other boats also have 10 pts.'],
  ])('says how many others are tied (%d)', (otherTiedCount, sentence) => {
    render(
      <ComparePanel
        show
        compareInfo={info({ otherTiedCount })}
        selectedBoatIds={[1, 2]}
      />,
    );
    expect(screen.getByText(sentence)).toBeInTheDocument();
  });

  it('says once, in the answer, that no rule separates them', () => {
    render(
      <ComparePanel
        show
        compareInfo={info({
          tieBreak: {
            steps: [
              {
                rule: 'RRS A8.2',
                subtitle: 'Scores from the last race back',
                note: 'Scores from the last race back: 1, 2 against 1, 2.',
                resolved: false,
              },
              {
                rule: '',
                note: 'No rule separates them, so they share the place.',
                resolved: false,
              },
            ],
            winner: null,
            rule: '',
            detail: '',
          },
        })}
        selectedBoatIds={[1, 2]}
      />,
    );
    expect(screen.getAllByText(/share the place/)).toHaveLength(1);
    expect(screen.getAllByText(/Scores from the last race back/)).toHaveLength(
      1,
    );
  });

  it('takes the route from the first SHRS step when none is sent', () => {
    const steps = [
      {
        rule: 'SHRS 5.7(i)',
        note: 'A single-heat event.',
        resolved: false,
      },
      {
        rule: 'RRS A8.1',
        note: 'Scores best first: no difference.',
        resolved: false,
      },
    ];
    render(
      <ComparePanel
        show
        compareInfo={info({
          routeStep: null,
          tieBreak: { steps, winner: null, rule: 'SHRS 5.7', detail: '' },
        })}
        selectedBoatIds={[1, 2]}
      />,
    );
    // Once, as the route, not again as a step.
    expect(screen.getAllByText('A single-heat event.')).toHaveLength(1);
    expect(screen.getByText(/Scores best first/)).toBeInTheDocument();
  });
});
