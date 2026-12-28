/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import HeatComponent from '../renderer/components/HeatComponent';
import { confirmAction, confirmChoice } from '../renderer/utils/userFeedback';
import {
  allowed,
  eventStatusView,
  refused,
  statusHeat,
} from './helpers/eventStatus';

jest.mock(
  'react-world-flags',
  () =>
    function ReactWorldFlagsMock() {
      return <span data-testid="flag" />;
    },
);

const reportInfoMock = jest.fn();
const reportSuccessMock = jest.fn();
const reportErrorMock = jest.fn();
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(async () => true),
  confirmChoice: jest.fn(async () => 'confirm'),
  reportInfo: (...args) => reportInfoMock(...args),
  reportSuccess: (...args) => reportSuccessMock(...args),
  reportError: (...args) => reportErrorMock(...args),
}));

/** readEventStatus after round 1, with this Final Series eligibility. */
const statusWith = (eligibility) =>
  jest.fn().mockResolvedValue(
    eventStatusView({
      series: 'qualifying',
      round: 1,
      heats: [statusHeat(11, 'Heat A1', 1), statusHeat(12, 'Heat B1', 1)],
      next: { kind: 'createRound', round: 2, finalSeries: eligibility.ok },
      createRound: allowed,
      startFinal: {
        ...(eligibility.ok ? allowed : refused('Not yet.', true)),
        eligibility,
      },
    }),
  );

describe('HeatComponent start final series integration (UI + IPC chain)', () => {
  const confirmActionMock = confirmAction;
  const confirmChoiceMock = confirmChoice;

  beforeEach(() => {
    const readAllHeats = jest.fn().mockResolvedValue([
      { heat_id: 11, heat_name: 'Heat A1', heat_type: 'Qualifying' },
      { heat_id: 12, heat_name: 'Heat B1', heat_type: 'Qualifying' },
    ]);

    const readAllRaces = jest
      .fn()
      .mockResolvedValue([{ race_id: 301, race_number: 1 }]);
    const readBoatsByHeat = jest.fn().mockResolvedValue([
      {
        boat_id: 'B1',
        sail_number: 1,
        country: 'CRO',
        name: 'A',
        surname: 'A',
      },
      {
        boat_id: 'B2',
        sail_number: 2,
        country: 'CRO',
        name: 'B',
        surname: 'B',
      },
    ]);

    const startFinalSeriesAtomic = jest
      .fn()
      .mockResolvedValue({ success: true, createdHeats: 2, assignedBoats: 4 });
    const readLeaderboard = jest.fn().mockResolvedValue([]);
    // Whether the Final Series may start is the event status's (regatta-core);
    // the renderer only renders prompts from it. Default: two fleets, one
    // completed race, no Rule 4.3.
    const readEventStatus = statusWith({
      ok: true,
      reason: 'OK',
      numFinalHeats: 2,
      completedQualifyingRaces: 1,
      rule43Applies: false,
      noRacesCompleted: false,
      raceCountBreakdown: [
        { name: 'Heat A1', count: 1 },
        { name: 'Heat B1', count: 1 },
      ],
    });

    window.electron = {
      sqlite: {
        heatRaceDB: {
          readAllHeats,
          readBoatsByHeat,
          readAllRaces,
          readLeaderboard,
          startFinalSeriesAtomic,
          readEventStatus,
        },
      },
    };

    reportInfoMock.mockReset();
    reportSuccessMock.mockReset();
    reportErrorMock.mockReset();
    confirmActionMock.mockReset();
    confirmActionMock.mockResolvedValue(true);
    confirmChoiceMock.mockReset();
    confirmChoiceMock.mockResolvedValue('confirm');
  });

  afterEach(() => {
    delete window.electron;
  });

  it('starts final series through a single atomic backend IPC call', async () => {
    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: /start final series\?/i }),
      ).toBeInTheDocument();
    });

    // Undo / History takes it back, so the question must not say it is final.
    const question = screen.getByRole('dialog', {
      name: /start final series\?/i,
    });
    expect(question).toHaveTextContent('take it back in Undo / History');
    expect(question).not.toHaveTextContent('cannot be undone');

    fireEvent.click(
      screen.getByRole('button', { name: /yes, start final series/i }),
    );

    await waitFor(() => {
      expect(
        window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
      ).toHaveBeenCalledTimes(1);
    });

    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).toHaveBeenCalledWith(77, false, true);

    expect(reportErrorMock).not.toHaveBeenCalled();
    expect(reportSuccessMock).toHaveBeenCalledWith('Final Series started');
  });

  it('offers a backup file in the same question, and goes on asking', async () => {
    const exportEventSnapshotToFile = jest.fn().mockResolvedValue({
      success: true,
      canceled: false,
    });
    window.electron.sqlite.heatRaceDB.exportEventSnapshotToFile =
      exportEventSnapshotToFile;
    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);
    fireEvent.click(
      await screen.findByRole('button', { name: /start final series/i }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /save a backup file/i }),
    );

    await waitFor(() =>
      expect(reportSuccessMock).toHaveBeenCalledWith('Backup saved'),
    );
    expect(exportEventSnapshotToFile).toHaveBeenCalledWith(77);
    expect(confirmActionMock).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { name: /start final series\?/i }),
    ).toBeInTheDocument();
    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).not.toHaveBeenCalled();
  });

  it('asks for SHRS 2026-1 Rule 4.3 choice at 6 races and applies it when confirmed', async () => {
    window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
      ok: true,
      reason: 'OK',
      numFinalHeats: 2,
      completedQualifyingRaces: 6,
      rule43Applies: true,
      noRacesCompleted: false,
      raceCountBreakdown: [
        { name: 'Heat A1', count: 6 },
        { name: 'Heat B1', count: 6 },
      ],
    });

    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: /start final series\?/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /yes, start final series/i }),
    );

    await waitFor(() => {
      expect(confirmChoiceMock).toHaveBeenCalledWith(
        expect.stringContaining(
          'SHRS 2026-1 Rule 4.3 applies for 6-7 completed qualifying races.',
        ),
        'Apply SHRS 2026-1 Rule 4.3?',
        {
          confirmLabel: 'Apply Rule 4.3',
          extraLabel: 'Skip Rule 4.3',
          extraClassName: 'btn-outline',
          cancelLabel: 'Cancel',
          confirmClassName: 'btn-success',
        },
      );
    });

    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).toHaveBeenCalledWith(77, false, true);
  });

  it('asks SHRS 4.3 choice before showing the final start confirmation modal', async () => {
    window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
      ok: true,
      reason: 'OK',
      numFinalHeats: 2,
      completedQualifyingRaces: 6,
      rule43Applies: true,
      noRacesCompleted: false,
      raceCountBreakdown: [
        { name: 'Heat A1', count: 6 },
        { name: 'Heat B1', count: 6 },
      ],
    });

    let resolveShs43Choice;
    const shs43ChoicePromise = new Promise((resolve) => {
      resolveShs43Choice = resolve;
    });
    confirmChoiceMock.mockImplementation(() => shs43ChoicePromise);

    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => {
      expect(confirmChoiceMock).toHaveBeenCalledWith(
        expect.stringContaining(
          'SHRS 2026-1 Rule 4.3 applies for 6-7 completed qualifying races.',
        ),
        'Apply SHRS 2026-1 Rule 4.3?',
        {
          confirmLabel: 'Apply Rule 4.3',
          extraLabel: 'Skip Rule 4.3',
          extraClassName: 'btn-outline',
          cancelLabel: 'Cancel',
          confirmClassName: 'btn-success',
        },
      );
    });

    expect(
      screen.queryByRole('dialog', { name: /start final series\?/i }),
    ).not.toBeInTheDocument();

    resolveShs43Choice('confirm');

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: /start final series\?/i }),
      ).toBeInTheDocument();
    });
  });

  it('skips temporary second exclusion when Skip Rule 4.3 is chosen', async () => {
    window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
      ok: true,
      reason: 'OK',
      numFinalHeats: 2,
      completedQualifyingRaces: 6,
      rule43Applies: true,
      noRacesCompleted: false,
      raceCountBreakdown: [
        { name: 'Heat A1', count: 6 },
        { name: 'Heat B1', count: 6 },
      ],
    });
    confirmChoiceMock.mockResolvedValue('extra');

    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: /start final series\?/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /yes, start final series/i }),
    );

    await waitFor(() => {
      expect(
        window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
      ).toHaveBeenCalledTimes(1);
    });

    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).toHaveBeenCalledWith(77, false, false);
  });

  it('refuses to start while the latest round is built but not sailed (parity R7)', async () => {
    // 7 races are completed, but round 8 is built and has no races: the
    // fleets are split from the races as sailed, so round 8 is undone (or
    // sailed) first. Nothing is asked and nothing starts.
    window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
      ok: false,
      reason: 'LATEST_ROUND_UNSAILED',
      numFinalHeats: 2,
      completedQualifyingRaces: 7,
      rule43Applies: false,
      noRacesCompleted: false,
      latestRoundUnsailed: true,
      latestRoundNumber: 8,
      raceCountBreakdown: [
        { name: 'Heat A8', count: 0 },
        { name: 'Heat B8', count: 0 },
      ],
    });

    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => {
      expect(reportInfoMock).toHaveBeenCalledWith(
        expect.stringContaining('Round 8 has been created but not sailed'),
        'Cannot start final series',
      );
    });
    expect(confirmActionMock).not.toHaveBeenCalled();
    expect(confirmChoiceMock).not.toHaveBeenCalled();
    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).not.toHaveBeenCalled();
  });

  it('stops the start, and starts nothing, when the Rule 4.3 question is cancelled (Escape counts as Cancel)', async () => {
    window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
      ok: true,
      reason: 'OK',
      numFinalHeats: 2,
      completedQualifyingRaces: 6,
      rule43Applies: true,
      noRacesCompleted: false,
      raceCountBreakdown: [
        { name: 'Heat A1', count: 6 },
        { name: 'Heat B1', count: 6 },
      ],
    });
    confirmChoiceMock.mockResolvedValue('cancel');

    render(<HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /start final series/i }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /start final series/i }),
    );

    await waitFor(() => expect(confirmChoiceMock).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole('dialog', { name: /start final series\?/i }),
    ).not.toBeInTheDocument();
    expect(
      window.electron.sqlite.heatRaceDB.startFinalSeriesAtomic,
    ).not.toHaveBeenCalled();
  });

  it.each([
    ['confirm', 'applied'],
    ['extra', 'not applied'],
  ])(
    'the final confirmation repeats the Rule 4.3 choice (%s -> %s)',
    async (choice, wording) => {
      window.electron.sqlite.heatRaceDB.readEventStatus = statusWith({
        ok: true,
        reason: 'OK',
        numFinalHeats: 2,
        completedQualifyingRaces: 6,
        rule43Applies: true,
        noRacesCompleted: false,
        raceCountBreakdown: [
          { name: 'Heat A1', count: 6 },
          { name: 'Heat B1', count: 6 },
        ],
      });
      confirmChoiceMock.mockResolvedValue(choice);

      render(
        <HeatComponent event={{ event_id: 77 }} onScoreHeat={jest.fn()} />,
      );
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /start final series/i }),
        ).toBeInTheDocument();
      });
      fireEvent.click(
        screen.getByRole('button', { name: /start final series/i }),
      );

      const dialog = await screen.findByRole('dialog', {
        name: /start final series\?/i,
      });
      expect(dialog).toHaveTextContent(`SHRS Rule 4.3: ${wording}.`);
    },
  );
});
