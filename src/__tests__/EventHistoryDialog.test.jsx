/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from './helpers/renderWithQuery';
import EventHistoryDialog from '../renderer/components/EventHistoryDialog';
import queryKeys from '../renderer/api/queryKeys';
import Navbar from '../renderer/components/Navbar';

const mockReadHistory = jest.fn();
const mockRevert = jest.fn();
const mockRestore = jest.fn();
const mockExportFile = jest.fn();
const mockRestoreFile = jest.fn();
const mockBackupFiles = [];
jest.mock('../renderer/api/db', () => ({
  eventDB: {
    readEventHistory: (...args) => mockReadHistory(...args),
    revertHistoryAction: (...args) => mockRevert(...args),
    restoreEventToHistoryPoint: (...args) => mockRestore(...args),
  },
  heatRaceDB: {
    // As the main process does: a file it writes is in the list it reads.
    exportEventSnapshotToFile: async (...args) => {
      const result = await mockExportFile(...args);
      if (result?.filePath) {
        mockBackupFiles.unshift({
          fileName: result.filePath.split('/').pop(),
          filePath: result.filePath,
          savedAt: '2026-11-05 18:00:00',
          exists: true,
        });
      }
      return result;
    },
    readBackupFiles: async () => [...mockBackupFiles],
    restoreEventSnapshotFromFile: (...args) => mockRestoreFile(...args),
  },
}));
const mockConfirm = jest.fn();
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: (...args) => mockConfirm(...args),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportError: jest.fn(),
}));

// What the other screens show of event 4 (and of another event), in the
// cache the dialog shares with them: an undo, a go-back or a restore must
// invalidate the event's queries, so every screen showing it reads it again.
function watchScreens(queryClient) {
  const shown = queryKeys.standings(4, 'qualifying');
  const other = queryKeys.standings(5, 'qualifying');
  queryClient.setQueryData(shown, []);
  queryClient.setQueryData(other, []);
  return {
    eventReread: () => queryClient.getQueryState(shown).isInvalidated,
    otherReread: () => queryClient.getQueryState(other).isInvalidated,
  };
}

const where = (sail) => ({ sail, heat_name: 'Heat A1', race_number: 1 });
const score = (position, points, status = 'FINISHED') => ({
  position,
  points,
  status,
});

const actions = [
  {
    action_id: 2,
    channel: 'updateRaceResult',
    at: '2026-05-02T12:30:00.000Z',
    changes: [
      {
        change_id: 10,
        table_name: 'Scores',
        op: 'update',
        row_key: '1',
        old_row: score(1, 1),
        new_row: score(1, 3, 'DSQ'),
        context: where('CRO 12'),
      },
      {
        change_id: 11,
        table_name: 'Scores',
        op: 'update',
        row_key: '2',
        old_row: score(2, 2),
        new_row: score(1, 1),
        context: where('ITA 5'),
      },
    ],
  },
  {
    action_id: 1,
    channel: 'submitHeatRaceScoresAtomic',
    at: '2026-05-02T12:00:00.000Z',
    changes: Array.from({ length: 8 }, (_, i) => ({
      change_id: i + 1,
      table_name: 'Scores',
      op: 'insert',
      row_key: String(i + 1),
      old_row: null,
      new_row: score(i + 1, i + 1),
      context: where(`CRO ${i + 20}`),
    })),
  },
];

describe('event history dialog', () => {
  beforeEach(() => {
    mockReadHistory.mockReset();
    mockRevert.mockReset();
  });

  it('lists actions newest first with their changes', async () => {
    mockReadHistory.mockResolvedValue(actions);
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);

    await screen.findAllByText('Result changed');
    expect(mockReadHistory).toHaveBeenCalledWith(4);
    // One line per action; what it changed is shown when asked for.
    expect(screen.queryByText(/CRO 12/)).not.toBeInTheDocument();
    const details = screen.getAllByRole('button', { name: /^Details: / });
    expect(details.map((b) => b.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/^Details: Result changed/),
      expect.stringMatching(/^Details: Race scored/),
    ]);
    fireEvent.click(details[0]);
    expect(
      screen.getByText(
        'CRO 12, Heat A1 race 1: place 1 (1 point) → DSQ (3 points)',
      ),
    ).toBeInTheDocument();
    fireEvent.click(details[1]);
    expect(screen.getByText(/CRO 27/)).toBeInTheDocument();
  });

  it('filters to the changes of one boat', async () => {
    mockReadHistory.mockResolvedValue(actions);
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    await screen.findAllByText('Result changed');

    fireEvent.change(screen.getByLabelText('Find a boat or heat'), {
      target: { value: 'ita 5' },
    });
    expect(screen.getByText(/ITA 5, Heat A1 race 1/)).toBeInTheDocument();
    expect(screen.queryByText(/CRO 12/)).not.toBeInTheDocument();
    expect(screen.queryByText('Race scored')).not.toBeInTheDocument();
    // A sail number is a whole number: CRO 2 is not CRO 20.
    fireEvent.change(screen.getByLabelText('Find a boat or heat'), {
      target: { value: 'CRO 2' },
    });
    expect(screen.getByText('Nothing found for “CRO 2”.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Find a boat or heat'), {
      target: { value: 'GBR 1' },
    });
    expect(screen.getByText('Nothing found for “GBR 1”.')).toBeInTheDocument();
  });

  it('says when nothing has been recorded, and reports failures', async () => {
    mockReadHistory.mockResolvedValueOnce([]);
    const { unmount } = render(
      <EventHistoryDialog eventId={4} onClose={jest.fn()} />,
    );
    expect(
      await screen.findByText(/No changes recorded yet/),
    ).toBeInTheDocument();
    unmount();

    mockReadHistory.mockRejectedValueOnce(
      new Error(
        'This event no longer exists (it may have been deleted in the meantime). Go back to the event list.',
      ),
    );
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the history: This event no longer exists',
    );
  });

  it('closes on Escape', async () => {
    mockReadHistory.mockResolvedValue([]);
    const onClose = jest.fn();
    render(<EventHistoryDialog eventId={4} onClose={onClose} />);
    await screen.findByText(/No changes recorded yet/);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('History button in the navbar', () => {
  it('only shows inside an event, and opens the history', async () => {
    mockReadHistory.mockResolvedValue([]);
    const { rerender } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole('button', { name: 'Undo / History' }),
    ).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <Navbar event={{ event_id: 7, event_name: 'Kup' }} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo / History' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Undo and history',
    });
    expect(
      await within(dialog).findByText(/No changes recorded yet/),
    ).toBeInTheDocument();
    expect(mockReadHistory).toHaveBeenCalledWith(7);
  });
});

describe('undo only one change', () => {
  // A race scored after the correction: undoing only the correction keeps it.
  const later = { ...actions[1], action_id: 3 };
  const history = [later, ...actions];

  beforeEach(() => {
    mockReadHistory.mockReset();
    mockRevert.mockReset();
  });

  const openDetails = async () => {
    fireEvent.click(
      await screen.findByRole('button', { name: /^Details: Result changed/ }),
    );
    return screen.getByRole('button', { name: /^Undo only this change: / });
  };

  it('is under Details of a result change only, and undoes it', async () => {
    const undone = [
      {
        action_id: 4,
        channel: 'revertHistoryAction',
        reverts_action_id: 2,
        reverts_channel: 'updateRaceResult',
        at: '2026-05-02T12:40:00.000Z',
        changes: [
          {
            change_id: 20,
            table_name: 'Scores',
            op: 'update',
            row_key: '1',
            old_row: score(1, 3, 'DSQ'),
            new_row: score(1, 1),
            context: where('CRO 12'),
          },
        ],
      },
      ...history,
    ];
    mockReadHistory
      .mockResolvedValueOnce(history)
      .mockResolvedValueOnce(undone);
    mockRevert.mockResolvedValue({ success: true, actionId: 4 });

    const { queryClient } = render(
      <EventHistoryDialog eventId={4} onClose={jest.fn()} />,
    );
    const screens = watchScreens(queryClient);
    const undo = await openDetails();
    // A scored race has no such button.
    screen
      .getAllByRole('button', { name: /^Details: Race scored/ })
      .forEach((b) => fireEvent.click(b));
    expect(
      screen.getAllByRole('button', { name: /^Undo only this change: / }),
    ).toHaveLength(1);

    fireEvent.click(undo);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '“Result changed” was undone. Everything else stayed as it was.',
    );
    expect(mockRevert).toHaveBeenCalledWith(4, 2);
    // Every screen reads again: sailor and boat details are taken back too,
    // and those are shown in every event the boat is in.
    expect(screens.eventReread()).toBe(true);
    expect(screens.otherReread()).toBe(true);

    // The undo is the last change, and the correction no longer counts.
    expect(
      screen.getByRole('region', { name: 'Where the event is now' }),
    ).toHaveTextContent('Last change: Undid “Result changed”');
    expect(screen.getByText('Taken back')).toBeInTheDocument();
  });

  it('shows why an undo was refused', async () => {
    mockReadHistory.mockResolvedValue(history);
    mockRevert.mockRejectedValue(
      new Error(
        'Cannot undo: CRO 12, Heat A1 race 1: place 1 (1 point) → DSQ (3 points) was changed again later by “Result changed”. Undo that change first.',
      ),
    );
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    fireEvent.click(await openDetails());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /changed again later by “Result changed”/,
    );
  });
});

describe('go back to a point in the history', () => {
  const heats = {
    action_id: 1,
    channel: 'createInitialHeatsAtomic',
    at: '2026-05-02T11:00:00.000Z',
    changes: [
      {
        change_id: 1,
        table_name: 'Heats',
        op: 'insert',
        row_key: '1',
        old_row: null,
        new_row: { heat_id: 1, heat_name: 'Heat A1' },
        context: {},
      },
    ],
  };
  const raced = { ...actions[1], action_id: 2 };
  const corrected = { ...actions[0], action_id: 3 };
  const history = [corrected, raced, heats];
  // Going back to right after the race: the correction is taken back.
  const restore = {
    action_id: 4,
    channel: 'restoreEventToHistoryPoint',
    restores_to_action_id: 2,
    at: '2026-05-02T13:00:00.000Z',
    changes: [
      {
        change_id: 30,
        table_name: 'Scores',
        op: 'update',
        row_key: '1',
        old_row: score(1, 3, 'DSQ'),
        new_row: score(1, 1),
        context: where('CRO 12'),
      },
    ],
  };

  beforeEach(() => {
    mockReadHistory.mockReset();
    mockRestore.mockReset();
    mockRevert.mockReset();
  });

  const button = (name) => screen.getByRole('button', { name });
  const now = () =>
    screen.getByRole('region', { name: 'Where the event is now' });

  const open = async (list = history) => {
    mockReadHistory.mockResolvedValue(list);
    const onClose = jest.fn();
    render(<EventHistoryDialog eventId={4} onClose={onClose} />);
    await screen.findByText('Race scored');
    return onClose;
  };

  it('is offered on every line but the one the event is at', async () => {
    await open();
    expect(
      screen
        .getAllByRole('button', { name: /^Go back to here/ })
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      expect.stringMatching(/^Go back to here: Race scored/),
      expect.stringMatching(/^Go back to here: Heats created: 1 heat/),
      // This event is older than its history: how it was before is a point.
      'Go back to here: Start of the history',
    ]);
    expect(
      screen.getByText('The event is here now').closest('li'),
    ).toHaveTextContent('Result changed');
    expect(now()).toHaveTextContent('Last change: Result changed');
    expect(
      screen.queryByRole('button', { name: 'Bring everything back' }),
    ).not.toBeInTheDocument();
  });

  it('goes back to the start of the history of an event older than it', async () => {
    mockRestore.mockResolvedValue({ success: true, actionId: 9 });
    await open();
    fireEvent.click(button('Go back to here: Start of the history'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'The event will be as it was at the start of the history.',
    );
    fireEvent.click(button('Yes, go back'));
    await screen.findByRole('status');
    expect(mockRestore).toHaveBeenCalledWith(4, 0);
  });

  it('asks first, naming everything that will be taken back; Cancel changes nothing', async () => {
    await open();
    fireEvent.click(button(/^Go back to here: Heats created/));
    const question = screen.getByRole('alertdialog');
    expect(question).toHaveTextContent('Go back to this point?');
    expect(question).toHaveTextContent('right after Heats created: 1 heat');
    expect(question).toHaveTextContent('2 changes will be taken back');
    expect(
      within(question)
        .getAllByRole('listitem')
        .map((li) => li.firstChild.textContent),
    ).toEqual(['Result changed', 'Race scored']);
    expect(question).toHaveTextContent('Nothing is lost');
    // The question is the only thing there, and focus is on the safe choice.
    expect(
      screen.queryByRole('button', { name: /^Go back to here/ }),
    ).not.toBeInTheDocument();
    expect(button('Cancel')).toHaveFocus();

    fireEvent.click(button('Cancel'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockRestore).not.toHaveBeenCalled();
  });

  it('Escape closes the question first, then the history', async () => {
    const onClose = await open();
    fireEvent.click(button(/^Go back to here: Race scored/));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('undoes the last change, tells the other screens, and offers the way back', async () => {
    mockReadHistory
      .mockResolvedValueOnce(history)
      .mockResolvedValueOnce([restore, ...history])
      .mockResolvedValue([
        { ...restore, action_id: 5, restores_to_action_id: 3 },
        restore,
        ...history,
      ]);
    mockRestore.mockResolvedValue({ success: true, actionId: 4 });
    const { queryClient } = render(
      <EventHistoryDialog eventId={4} onClose={jest.fn()} />,
    );
    const screens = watchScreens(queryClient);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Undo last change' }),
    );
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Undo “Result changed”?',
    );
    expect(screens.eventReread()).toBe(false);
    fireEvent.click(button('Yes, undo it'));
    expect(await screen.findByRole('status')).toHaveTextContent('Done.');
    expect(mockRestore).toHaveBeenLastCalledWith(4, 2);
    expect(screens.eventReread()).toBe(true);

    // The place moved, what was taken back is marked, and the going back is
    // not one more line on top.
    expect(now()).toHaveTextContent(
      'You went back. The event is now as it was right after Race scored',
    );
    expect(
      screen.getByText('The event is here now').closest('li'),
    ).toHaveTextContent('Race scored');
    expect(screen.getAllByText('Taken back')).toHaveLength(1);
    expect(screen.queryByText(/Went back to/)).not.toBeInTheDocument();
    expect(button(/^Return to here: Result changed/)).toBeEnabled();

    fireEvent.click(button('Bring everything back'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Bring back 1 change?',
    );
    fireEvent.click(button('Yes, bring it back'));
    await screen.findByRole('status');
    expect(mockRestore).toHaveBeenLastCalledWith(4, 3);
    expect(now()).toHaveTextContent('Last change: Result changed');
    expect(screen.queryByText('Taken back')).not.toBeInTheDocument();
  });

  it('shows why going back was refused, without the technical wrapping', async () => {
    await open();
    mockRestore.mockRejectedValue(
      new Error(
        "Error invoking remote method 'restoreEventToHistoryPoint': Error: Cannot go back: the data no longer matches the history (it was changed another way). Nothing was changed; a backup was saved.",
      ),
    );
    fireEvent.click(button(/^Go back to here: Heats created/));
    fireEvent.click(button('Yes, go back'));
    const alert = await screen.findByText(
      /^Cannot go back: the data no longer matches/,
    );
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert.textContent).not.toMatch(/Error invoking/);
    // The question stays, so the user can cancel or try again.
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('a double click goes back once, and cannot be closed while it works', async () => {
    const onClose = await open();
    let finish;
    mockRestore.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent.click(button(/^Go back to here: Heats created/));
    const go = button('Yes, go back');
    fireEvent.click(go);
    fireEvent.click(go);
    expect(go).toBeDisabled();
    expect(go).toHaveTextContent('Please wait…');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(mockRestore).toHaveBeenCalled());
    finish({ success: true, actionId: 9 });
    await screen.findByRole('status');
    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it('draws a long history in parts', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      ...actions[1],
      action_id: 60 - i,
    }));
    mockReadHistory.mockResolvedValue(many);
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Show older changes (20 more)',
      }),
    );
    expect(screen.getAllByRole('button', { name: /^Details/ })).toHaveLength(
      60,
    );
  });
});

describe('backup file in the history dialog', () => {
  beforeEach(() => {
    mockReadHistory.mockResolvedValue([]);
    mockExportFile.mockReset();
    mockRestoreFile.mockReset();
    mockConfirm.mockReset();
    window.localStorage.clear();
  });

  it('saves the event to a file and lists it', async () => {
    mockExportFile.mockResolvedValue({ filePath: '/usb/kup.json' });
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Backup file' }));
    await act(async () => {}); // the list of earlier files is read
    fireEvent.click(screen.getByRole('button', { name: /Save backup file/ }));
    expect(await screen.findByText(/Saved recently: kup\.json/)).toBeVisible();
    mockBackupFiles.length = 0;
    expect(mockExportFile).toHaveBeenCalledWith(4);
  });

  it('restores from a file after asking, and the pages reload', async () => {
    mockConfirm.mockResolvedValue(true);
    mockRestoreFile.mockResolvedValue({ ok: true });
    const { queryClient } = render(
      <EventHistoryDialog eventId={4} onClose={jest.fn()} />,
    );
    const screens = watchScreens(queryClient);
    fireEvent.click(await screen.findByRole('button', { name: 'Backup file' }));
    fireEvent.click(screen.getByRole('button', { name: /Restore from file/ }));
    await screen.findByText(/No changes recorded yet/);
    // A file can bring sailors and boats too: everything is read again.
    await waitFor(() => expect(screens.eventReread()).toBe(true));
    expect(mockConfirm.mock.calls[0][0]).toMatch(/will be replaced/);
    expect(mockRestoreFile).toHaveBeenCalledWith(4);
  });

  it('does nothing when the restore is not confirmed', async () => {
    mockConfirm.mockResolvedValue(false);
    render(<EventHistoryDialog eventId={4} onClose={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Backup file' }));
    fireEvent.click(screen.getByRole('button', { name: /Restore from file/ }));
    await waitFor(() => expect(mockConfirm).toHaveBeenCalled());
    expect(mockRestoreFile).not.toHaveBeenCalled();
  });
});
