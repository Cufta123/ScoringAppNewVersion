/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import { confirmAction } from '../renderer/utils/userFeedback';

const mockLeftPage = jest.fn();
jest.mock('../renderer/hooks/useLeaderboard', () => jest.fn());
jest.mock(
  '../renderer/components/Navbar',
  () =>
    function ({ guardNavigation }) {
      return (
        <header>
          Navbar Mock
          <button
            type="button"
            onClick={() => guardNavigation(() => mockLeftPage())}
          >
            Navbar Entries
          </button>
        </header>
      );
    },
);
jest.mock(
  '../renderer/components/leaderboard/LeaderboardToolbar',
  () =>
    function ({ onExport }) {
      return (
        <div>
          Leaderboard Toolbar Mock
          <button type="button" onClick={onExport}>
            Export mock
          </button>
        </div>
      );
    },
);
const mockExportDialog = jest.fn();
jest.mock('../renderer/components/export/ResultsExportDialog', () => ({
  __esModule: true,
  default: (props) => {
    mockExportDialog(props);
    return <div>Export Dialog Mock</div>;
  },
}));
jest.mock(
  '../renderer/components/leaderboard/SectionDivider',
  () =>
    function () {
      return <div>Section Divider Mock</div>;
    },
);
jest.mock(
  '../renderer/components/leaderboard/QualifyingTable',
  () =>
    function () {
      return <div>Qualifying Table Mock</div>;
    },
);
jest.mock(
  '../renderer/components/leaderboard/FinalFleetTable',
  () =>
    function () {
      return <div>Final Fleet Table Mock</div>;
    },
);
jest.mock(
  '../renderer/components/leaderboard/RdgLegend',
  () =>
    function () {
      return <div>RDG Legend Mock</div>;
    },
);
jest.mock(
  '../renderer/components/shared/EmptyState',
  () =>
    function ({ title }) {
      return <div>{title}</div>;
    },
);
jest.mock(
  '../renderer/components/shared/LoadingState',
  () =>
    function ({ label }) {
      return <div>{label}</div>;
    },
);
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
  reportError: jest.fn(),
}));

const useLeaderboard = require('../renderer/hooks/useLeaderboard');
const LeaderboardPage =
  require('../renderer/pages/LeaderboardPage/LeaderboardPage').default;

const baseLeaderboardHook = {
  changes: { cells: new Set(), lines: [] },
  editSteps: { lastStep: null, undoneStep: null, undo() {}, redo() {} },
  eventLeaderboard: [],
  loading: false,
  finalSeriesStarted: false,
  editMode: false,
  editableLeaderboard: [],
  shiftPositions: false,
  compareMode: false,
  selectedBoatIds: [],
  rdgMeta: {},
  rdg2Picker: null,
  hasUnsavedChanges: false,
  hasEventData: true,
  hasFinalData: false,
  groupedLeaderboard: {},
  sortedGroups: [],
  compareInfo: null,
  setShiftPositions: jest.fn(),
  setCompareMode: jest.fn(),
  setSelectedBoatIds: jest.fn(),
  setRdg2Picker: jest.fn(),
  toggleEditMode: jest.fn(),
  handleSave: jest.fn(),
  handleRaceChange: jest.fn(),
  confirmRdg2: jest.fn(),
  handleCompareRowClick: jest.fn(),
  reportInvalidCell: jest.fn(),
  invalidCells: {},
  exportAs: jest.fn(),
  getFlagCode: jest.fn(),
};

const event = {
  event_id: 3,
  event_name: 'Spring Cup',
};

const renderLeaderboardPage = (entry) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/" element={<div>Home Screen</div>} />
        <Route path="/event/:name" element={<div>Event Screen</div>} />
        <Route
          path="/event/:eventName/leaderboard"
          element={<LeaderboardPage />}
        />
      </Routes>
    </MemoryRouter>,
  );

describe('LeaderboardPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLeaderboard.mockReturnValue(baseLeaderboardHook);
    confirmAction.mockResolvedValue(true);
    window.electron = {
      sqlite: {
        eventDB: {
          readAllEvents: jest.fn().mockResolvedValue([event]),
        },
      },
    };
  });

  it('redirects home when the event cannot be resolved from the URL', async () => {
    window.electron.sqlite.eventDB.readAllEvents.mockResolvedValue([]);

    renderLeaderboardPage('/event/unknown/leaderboard');

    await waitFor(() => {
      expect(screen.getByText('Home Screen')).toBeInTheDocument();
    });
    expect(
      screen.queryByText('Leaderboard Toolbar Mock'),
    ).not.toBeInTheDocument();
  });

  it('resolves the event from the URL when route state is missing', async () => {
    renderLeaderboardPage('/event/Spring Cup/leaderboard');

    expect(
      await screen.findByText('Leaderboard Toolbar Mock'),
    ).toBeInTheDocument();
  });

  it('renders leaderboard content for valid event', () => {
    renderLeaderboardPage({
      pathname: '/event/Spring Cup/leaderboard',
      state: { event },
    });

    expect(screen.getByText('Leaderboard Toolbar Mock')).toBeInTheDocument();
    expect(screen.getByText('Qualifying Table Mock')).toBeInTheDocument();
  });

  it('asks for confirmation before leaving with unsaved changes', async () => {
    useLeaderboard.mockReturnValue({
      ...baseLeaderboardHook,
      hasUnsavedChanges: true,
    });
    confirmAction.mockResolvedValue(false);

    renderLeaderboardPage({
      pathname: '/event/Spring Cup/leaderboard',
      state: { event },
    });

    // Every navigation from the navbar runs through the page's check.
    fireEvent.click(screen.getByRole('button', { name: 'Navbar Entries' }));

    await waitFor(() => {
      expect(confirmAction).toHaveBeenCalledWith(
        'You have unsaved leaderboard changes. Leave this page and discard them?',
        'Unsaved changes',
        { confirmLabel: 'Leave and discard', confirmClassName: 'btn-danger' },
      );
    });

    expect(mockLeftPage).not.toHaveBeenCalled();
  });

  it('editing the qualifying results shows their table, not the fleets', () => {
    const finals = {
      ...baseLeaderboardHook,
      finalSeriesStarted: true,
      hasFinalData: true,
      groupedLeaderboard: { Gold: [] },
      sortedGroups: ['Gold'],
    };
    const page = {
      pathname: '/event/Spring Cup/leaderboard',
      state: { event },
    };
    useLeaderboard.mockReturnValue(finals);
    const { unmount } = renderLeaderboardPage(page);
    expect(screen.getByText('Final Fleet Table Mock')).toBeInTheDocument();
    expect(screen.queryByText('Qualifying Table Mock')).toBeNull();
    unmount();

    useLeaderboard.mockReturnValue({
      ...finals,
      editMode: true,
      editingQualifying: true,
    });
    renderLeaderboardPage(page);
    expect(screen.getByText('Qualifying Table Mock')).toBeInTheDocument();
    expect(screen.queryByText('Final Fleet Table Mock')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'no boat moves to another fleet',
    );
  });

  it('exports the SAVED results, never the edit draft', () => {
    const saved = [{ boat_id: 1, races: ['3'], name: 'Saved' }];
    const savedQualifying = [{ boat_id: 1, races: ['4'], name: 'Saved Q' }];
    const draft = [{ boat_id: 1, races: ['99'], name: 'Draft' }];
    useLeaderboard.mockReturnValue({
      ...baseLeaderboardHook,
      editMode: true,
      hasUnsavedChanges: true,
      leaderboard: saved,
      eventLeaderboard: savedQualifying,
      editableLeaderboard: draft,
    });

    renderLeaderboardPage({
      pathname: '/event/Spring Cup/leaderboard',
      state: { event },
    });
    expect(screen.queryByText('Export Dialog Mock')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Export mock' }));

    expect(screen.getByText('Export Dialog Mock')).toBeInTheDocument();
    const props = mockExportDialog.mock.calls.at(-1)[0];
    expect(props.leaderboard).toBe(saved);
    expect(props.eventLeaderboard).toBe(savedQualifying);
    // The dialog is told there are unsaved edits, so it can say they are left out.
    expect(props.hasUnsavedEdits).toBe(true);
    expect(JSON.stringify(props)).not.toContain('Draft');
  });
});
