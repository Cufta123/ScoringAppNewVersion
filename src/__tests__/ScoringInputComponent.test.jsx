/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from './helpers/renderWithQuery';
import ScoringInputComponent from '../renderer/components/ScoringInputComponent';
import { reportError, reportWarning } from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportWarning: jest.fn(),
}));

const makeBoat = (
  id,
  sail,
  name = 'Sailor',
  surname = 'Test',
  country = 'CRO',
) => ({
  boat_id: id,
  sail_number: sail,
  name,
  surname,
  country,
});

const makeHeat = (heatId, heatName, boats) => ({
  heat_id: heatId,
  heat_name: heatName,
  boats,
});

describe('ScoringInputComponent', () => {
  let readBoatsByHeat;

  beforeEach(() => {
    jest.clearAllMocks();
    readBoatsByHeat = jest.fn();
    window.electron = {
      sqlite: {
        heatRaceDB: {
          readBoatsByHeat,
        },
      },
    };
  });

  it('renders boats and loads valid boats for selected heat', async () => {
    const boats = [makeBoat(1, 101, 'Ana'), makeBoat(2, 102, 'Ivo')];
    readBoatsByHeat.mockResolvedValueOnce(boats);

    render(
      <ScoringInputComponent
        heat={makeHeat(11, 'Heat A1', boats)}
        onSubmit={jest.fn()}
      />,
    );

    // The sail number first: a boat is looked up by it.
    const headings = screen.getAllByRole('columnheader');
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Sail #',
      'Sailor',
      'Country',
      'Place',
      'Penalty',
    ]);
    const cells = screen.getAllByRole('row')[1].querySelectorAll('td');
    expect(cells[0]).toHaveTextContent(/^101$/);
    expect(screen.getByText('Ana Test')).toBeInTheDocument();
    expect(screen.getByText('Ivo Test')).toBeInTheDocument();

    await waitFor(() => {
      expect(readBoatsByHeat).toHaveBeenCalledWith(11);
    });
  });

  describe('two nations, one sail number (ITA 12, CRO 12)', () => {
    const boats = [
      makeBoat(1, 12, 'Ana', 'Test', 'ITA'),
      makeBoat(2, 12, 'Ivo', 'Test', 'CRO'),
      makeBoat(3, 7, 'Eva', 'Test', 'CRO'),
    ];
    const renderHeat = (onSubmit = jest.fn()) => {
      readBoatsByHeat.mockResolvedValueOnce(boats);
      render(
        <ScoringInputComponent
          heat={makeHeat(30, 'Heat A1', boats)}
          onSubmit={onSubmit}
        />,
      );
      return onSubmit;
    };
    const type = (text) => {
      const input = screen.getByLabelText('Add sail numbers manually');
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
    };

    it('the number alone asks which boat and adds none', async () => {
      renderHeat();
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      type('12');
      // Said under the typing box, in the page (a toast sat on the finish
      // list's buttons).
      expect(screen.getByText('Which boat?')).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(
        /type ITA 12 or CRO 12/,
      );
      expect(reportWarning).not.toHaveBeenCalled();
      expect(screen.queryByText('Sail #ITA 12')).not.toBeInTheDocument();
      expect(screen.queryByText('Sail #CRO 12')).not.toBeInTheDocument();
    });

    it('typed with national letters, or clicked, each boat is scored', async () => {
      const onSubmit = renderHeat();
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      type('cro 12, 7');
      fireEvent.click(screen.getByText('Ana Test'));
      expect(screen.getByText('Sail #CRO 12')).toBeInTheDocument();
      expect(screen.getByText('Sail #ITA 12')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith([
          { boatNumber: 'CRO 12', place: 1, status: 'FINISHED' },
          { boatNumber: '7', place: 2, status: 'FINISHED' },
          { boatNumber: 'ITA 12', place: 3, status: 'FINISHED' },
        ]),
      );
    });
  });

  it('adds boat on row click and submits FINISHED place', async () => {
    const boats = [makeBoat(1, 101, 'Ana')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(12, 'Heat A2', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      {
        boatNumber: '101',
        place: 1,
        status: 'FINISHED',
      },
    ]);
  });

  // RULE-M12 / RRS A7: boats tied at the finishing line share a place. The
  // backend already averages the points for a shared place; before this there
  // was no way to record the dead heat, because the finish order forced
  // strictly distinct places.
  describe('RRS A7 dead heats (RULE-M12)', () => {
    const threeBoats = [
      makeBoat(1, 101, 'Ana'),
      makeBoat(2, 102, 'Ivo'),
      makeBoat(3, 103, 'Mia'),
    ];

    const renderWithThree = async (onSubmit) => {
      readBoatsByHeat.mockResolvedValueOnce(threeBoats);
      render(
        <ScoringInputComponent
          heat={makeHeat(31, 'Heat A1', threeBoats)}
          onSubmit={onSubmit}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Ana Test'));
      fireEvent.click(screen.getByText('Ivo Test'));
      fireEvent.click(screen.getByText('Mia Test'));
    };

    it('submits a shared place for two boats tied at the line', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      // Mark 102 (2nd) as tied with 101 (1st).
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 102 tied with the boat above',
        }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      // Both tie for 1st; the next boat takes 3rd (RRS A7).
      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '102', place: 1, status: 'FINISHED' },
        { boatNumber: '103', place: 3, status: 'FINISHED' },
      ]);
    });

    it('says on the screen what a tie did: who is level, and the place they share', async () => {
      await renderWithThree(jest.fn());
      const tie = (sail) =>
        screen.getByRole('button', {
          name: `Sail ${sail} tied with the boat above`,
        });
      const rowOf = (sail) =>
        screen.getByText(`Sail #${sail}`).closest('.finish-item');

      // Before: the button says what pressing it does, and with whom.
      expect(tie(102)).toHaveTextContent('Tie with above');
      expect(screen.queryByText(/Level with/)).toBeNull();

      fireEvent.click(tie(102));
      // The tied row says it in words, and the two rows are one block.
      expect(rowOf(102)).toHaveTextContent(
        'Level with 101: they share place 1',
      );
      expect(rowOf(102)).toHaveClass('is-tied');
      expect(rowOf(101)).toHaveClass('has-tie-below');
      expect(rowOf(103)).not.toHaveClass('is-tied');
      expect(tie(102)).toHaveTextContent('Untie');
      expect(tie(102)).toHaveAttribute('aria-pressed', 'true');

      // A third boat joining names the whole group.
      fireEvent.click(tie(103));
      expect(rowOf(103)).toHaveTextContent(
        'Level with 101 and 102: they share place 1',
      );

      // Untie the middle boat: she gets a place of her own, 103 stays level
      // with her only.
      fireEvent.click(tie(102));
      expect(rowOf(102)).not.toHaveTextContent(/Level with/);
      expect(rowOf(103)).toHaveTextContent(
        'Level with 102: they share place 2',
      );
    });

    it('shows the shared place in the finish order', async () => {
      await renderWithThree(jest.fn());

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 102 tied with the boat above',
        }),
      );

      expect(
        screen.getByLabelText('Finishing place for sail 102 (currently 1)'),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText('Finishing place for sail 103 (currently 3)'),
      ).toBeInTheDocument();
    });

    it('is reversible — untoggling restores distinct places', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      const tieBtn = screen.getByRole('button', {
        name: 'Sail 102 tied with the boat above',
      });
      fireEvent.click(tieBtn);
      fireEvent.click(tieBtn);
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '102', place: 2, status: 'FINISHED' },
        { boatNumber: '103', place: 3, status: 'FINISHED' },
      ]);
    });

    it('cannot tie the first boat, and drops the tie when a penalty is applied', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      expect(
        screen.getByRole('button', {
          name: 'Sail 101 tied with the boat above',
        }),
      ).toBeDisabled();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 102 tied with the boat above',
        }),
      );
      // A penalised boat is not "tied at the finishing line": the mark is
      // dropped and 102 moves to the end of the order (SHRS 5.3).
      fireEvent.change(screen.getByLabelText('Penalty for sail 102'), {
        target: { value: 'DNF' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '103', place: 2, status: 'FINISHED' },
        { boatNumber: '102', place: 3, status: 'DNF' },
      ]);
    });

    it('drops a tie when the boat above it is penalised (no silent rebind)', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      // 103 is tied with 102 (the boat directly above it).
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 103 tied with the boat above',
        }),
      );
      // Penalise 102 — the boat ABOVE the tie — which displaces it to the end.
      fireEvent.change(screen.getByLabelText('Penalty for sail 102'), {
        target: { value: 'DNF' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      // 103 must NOT silently rebind to 101: it is now alone in 2nd.
      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '103', place: 2, status: 'FINISHED' },
        { boatNumber: '102', place: 3, status: 'DNF' },
      ]);
    });

    it('a position-keeping penalty keeps the shared (tied) place', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 102 tied with the boat above',
        }),
      );
      // ZFP keeps its finishing place, so a tied boat keeps the shared place.
      fireEvent.change(screen.getByLabelText('Penalty for sail 102'), {
        target: { value: 'ZFP' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '102', place: 1, status: 'ZFP' },
        { boatNumber: '103', place: 3, status: 'FINISHED' },
      ]);
    });

    it('prunes a tie when a reorder breaks its adjacency', async () => {
      const onSubmit = jest.fn();
      await renderWithThree(onSubmit);

      // 103 is tied with 102 (the boat directly above it).
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Sail 103 tied with the boat above',
        }),
      );

      // Move 103 up one place: order becomes 101, 103, 102. 102 and 103 are
      // still adjacent, but the directional tie (102 above 103) is broken.
      fireEvent.click(screen.getByRole('button', { name: 'Move sail 103 up' }));

      // Move 103 back down: order is 101, 102, 103 again. The stale tie must
      // NOT silently re-activate, so 103 keeps its own place (3rd).
      fireEvent.click(
        screen.getByRole('button', { name: 'Move sail 103 down' }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '102', place: 2, status: 'FINISHED' },
        { boatNumber: '103', place: 3, status: 'FINISHED' },
      ]);
    });

    it('drags a boat to the intended index, not always to the end', async () => {
      const onSubmit = jest.fn();
      readBoatsByHeat.mockResolvedValueOnce(threeBoats);
      const { container } = render(
        <ScoringInputComponent
          heat={makeHeat(32, 'Heat A1', threeBoats)}
          onSubmit={onSubmit}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Ana Test'));
      fireEvent.click(screen.getByText('Ivo Test'));
      fireEvent.click(screen.getByText('Mia Test'));

      const items = container.querySelectorAll('.finish-item');
      expect(items).toHaveLength(3);

      // Drag 103 (last) over 102 (middle) and drop: it must land at index 1,
      // not be appended after the last item.
      fireEvent.dragStart(items[2]);
      fireEvent.dragOver(items[1]);
      fireEvent.drop(items[1]);

      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(onSubmit).toHaveBeenCalledWith([
        { boatNumber: '101', place: 1, status: 'FINISHED' },
        { boatNumber: '103', place: 2, status: 'FINISHED' },
        { boatNumber: '102', place: 3, status: 'FINISHED' },
      ]);
    });

    it.each([
      // From the first place: the line is drawn above 103, so between the
      // two others, and that is where she goes.
      ['the line between two rows', (ul, items) => [items[2], items[2]], '213'],
      ['the free space below the list', (ul) => [ul, ul], '231'],
      ['her own place', (ul, items) => [items[1], items[1]], '123'],
    ])('drags a boat down onto %s', async (_where, target, order) => {
      const onSubmit = jest.fn();
      readBoatsByHeat.mockResolvedValueOnce(threeBoats);
      const { container } = render(
        <ScoringInputComponent
          heat={makeHeat(33, 'Heat A1', threeBoats)}
          onSubmit={onSubmit}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Ana Test'));
      fireEvent.click(screen.getByText('Ivo Test'));
      fireEvent.click(screen.getByText('Mia Test'));

      const items = container.querySelectorAll('.finish-item');
      const [over, on] = target(container.querySelector('.finish-list'), items);
      fireEvent.dragStart(items[0]);
      fireEvent.dragOver(over);
      expect(container.querySelectorAll('.drop-indicator')).toHaveLength(1);
      fireEvent.drop(on);
      expect(container.querySelectorAll('.drop-indicator')).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(
        onSubmit.mock.calls[0][0].map((b) => b.boatNumber.slice(-1)).join(''),
      ).toBe(order);
    });

    it('the lower half of a row is the place after her', async () => {
      const onSubmit = jest.fn();
      readBoatsByHeat.mockResolvedValueOnce(threeBoats);
      const { container } = render(
        <ScoringInputComponent
          heat={makeHeat(34, 'Heat A1', threeBoats)}
          onSubmit={onSubmit}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      fireEvent.click(screen.getByText('Ana Test'));
      fireEvent.click(screen.getByText('Ivo Test'));
      fireEvent.click(screen.getByText('Mia Test'));
      const items = container.querySelectorAll('.finish-item');
      items[2].getBoundingClientRect = () => ({ top: 100, height: 40 });
      fireEvent.dragStart(items[0]);
      const over = createEvent.dragOver(items[2]);
      Object.defineProperty(over, 'clientY', { value: 135 });
      fireEvent(items[2], over);
      fireEvent.drop(items[2]);
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
      expect(onSubmit.mock.calls[0][0].map((b) => b.boatNumber)).toEqual([
        '102',
        '103',
        '101',
      ]);
    });
  });

  it('auto-includes boat when DNC penalty is selected and submits it', async () => {
    const boats = [makeBoat(1, 101, 'Ana')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(13, 'Heat A3', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Penalty for sail 101'), {
      target: { value: 'DNC' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      {
        boatNumber: '101',
        place: 1,
        status: 'DNC',
      },
    ]);
  });

  it('keeps position for ZFP penalty and submits status', async () => {
    const boats = [makeBoat(1, 101, 'Ana')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(14, 'Heat A4', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test'));
    fireEvent.change(screen.getByLabelText('Penalty for sail 101'), {
      target: { value: 'ZFP' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      {
        boatNumber: '101',
        place: 1,
        status: 'ZFP',
      },
    ]);
  });

  it('does not submit when not all boats are accounted for', async () => {
    const boats = [makeBoat(1, 101, 'Ana'), makeBoat(2, 102, 'Ivo')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(15, 'Heat B1', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(reportWarning).toHaveBeenCalledWith(
      expect.stringContaining('Still missing: sail 102.'),
      'Some boats are not scored yet',
      // The boat table marks them too, so this toast closes by itself.
      { inline: true },
    );
  });

  describe('boats missing after a failed submit', () => {
    const setup = async () => {
      const boats = [
        makeBoat(1, 101, 'Ana'),
        makeBoat(2, 102, 'Ivo'),
        makeBoat(3, 103, 'Eva'),
      ];
      readBoatsByHeat.mockResolvedValueOnce(boats);
      render(
        <ScoringInputComponent
          heat={makeHeat(30, 'Heat C1', boats)}
          onSubmit={jest.fn()}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
    };
    const rowOf = (name) => screen.getAllByText(name)[0].closest('tr');

    it('marks them in the boat table with a text badge, and nothing before', async () => {
      await setup();
      fireEvent.click(screen.getByText('Ana Test'));
      expect(screen.queryByText('Not scored')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

      expect(screen.getAllByText('Not scored')).toHaveLength(2);
      expect(rowOf('Ivo Test')).toHaveClass('is-missing');
      expect(rowOf('Eva Test')).toHaveClass('is-missing');
      expect(rowOf('Ana Test')).not.toHaveClass('is-missing');
    });

    it('keeps the toast short: the boats and one instruction', async () => {
      await setup();
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
      const [message, title] = reportWarning.mock.calls[0];
      expect(title).toBe('Some boats are not scored yet');
      expect(message.split('\n')).toHaveLength(2);
      expect(message).toContain('Still missing: sail 101, sail 102, sail 103.');
    });

    it('clears the mark of a boat as soon as it gets a place or a penalty', async () => {
      await setup();
      fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
      expect(screen.getAllByText('Not scored')).toHaveLength(3);

      fireEvent.click(screen.getByText('Ana Test'));
      expect(rowOf('Ana Test')).not.toHaveClass('is-missing');
      expect(screen.getAllByText('Not scored')).toHaveLength(2);

      fireEvent.change(screen.getByLabelText('Penalty for sail 102'), {
        target: { value: 'DNS' },
      });
      expect(rowOf('Ivo Test')).not.toHaveClass('is-missing');
      expect(screen.getAllByText('Not scored')).toHaveLength(1);
    });

    it('scrolls the first missing boat into view on every failed submit', async () => {
      const scrollIntoView = jest.fn();
      window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
      try {
        await setup();
        fireEvent.click(screen.getByText('Ana Test'));
        fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
        expect(scrollIntoView.mock.instances[0]).toBe(rowOf('Ivo Test'));
        fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));
        expect(scrollIntoView).toHaveBeenCalledTimes(2);
      } finally {
        delete window.HTMLElement.prototype.scrollIntoView;
      }
    });
  });

  describe('boat rows from the keyboard', () => {
    it('are focusable and Enter or Space adds the boat', async () => {
      const boats = [makeBoat(1, 101, 'Ana'), makeBoat(2, 102, 'Ivo')];
      readBoatsByHeat.mockResolvedValueOnce(boats);
      render(
        <ScoringInputComponent
          heat={makeHeat(31, 'Heat C2', boats)}
          onSubmit={jest.fn()}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      const ana = screen.getByText('Ana Test').closest('tr');
      const ivo = screen.getByText('Ivo Test').closest('tr');
      expect(ana).toHaveAttribute('tabindex', '0');

      fireEvent.keyDown(ana, { key: 'Enter' });
      expect(ana).toHaveClass('is-added');
      fireEvent.keyDown(ivo, { key: ' ' });
      expect(ivo).toHaveClass('is-added');
    });

    it('do not react to keys pressed inside the penalty select', async () => {
      const boats = [makeBoat(1, 101, 'Ana')];
      readBoatsByHeat.mockResolvedValueOnce(boats);
      render(
        <ScoringInputComponent
          heat={makeHeat(32, 'Heat C3', boats)}
          onSubmit={jest.fn()}
        />,
      );
      await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());
      fireEvent.keyDown(screen.getByLabelText('Penalty for sail 101'), {
        key: 'Enter',
      });
      expect(screen.getByText('Ana Test').closest('tr')).not.toHaveClass(
        'is-added',
      );
    });
  });

  it('removing a boat clears penalty and blocks submit as incomplete', async () => {
    const boats = [makeBoat(1, 101, 'Ana')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(16, 'Heat B2', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Penalty for sail 101'), {
      target: { value: 'DNC' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove sail 101 from finish order' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(reportWarning).toHaveBeenCalled();
  });

  it('allows manual add by input and Add button only for valid sail numbers', async () => {
    const boats = [makeBoat(1, 101, 'Ana')];
    readBoatsByHeat.mockResolvedValueOnce(boats);

    render(
      <ScoringInputComponent
        heat={makeHeat(17, 'Heat B3', boats)}
        onSubmit={jest.fn()}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Add sail numbers manually'), {
      target: { value: '999' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add sail number to finish order' }),
    );
    expect(screen.queryByText('Sail #999')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Add sail numbers manually'), {
      target: { value: '101' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add sail number to finish order' }),
    );
    expect(screen.getByText('Sail #101')).toBeInTheDocument();
  });

  it('reorders boats with arrow controls and submits updated places', async () => {
    const boats = [makeBoat(1, 101, 'Ana'), makeBoat(2, 102, 'Ivo')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(18, 'Heat B4', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test'));
    fireEvent.click(screen.getByText('Ivo Test'));

    fireEvent.click(screen.getByRole('button', { name: 'Move sail 102 up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      {
        boatNumber: '102',
        place: 1,
        status: 'FINISHED',
      },
      {
        boatNumber: '101',
        place: 2,
        status: 'FINISHED',
      },
    ]);
  });

  it('moves a boat when a finishing place is typed directly', async () => {
    const boats = [makeBoat(1, 101, 'Ana'), makeBoat(2, 102, 'Ivo')];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(19, 'Heat B5', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test')); // 101 -> place 1
    fireEvent.click(screen.getByText('Ivo Test')); // 102 -> place 2

    // Type place 1 for sail 102 and commit — it should jump ahead of 101.
    const placeInput = screen.getByLabelText(/Finishing place for sail 102/);
    fireEvent.change(placeInput, { target: { value: '1' } });
    fireEvent.blur(placeInput);

    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      { boatNumber: '102', place: 1, status: 'FINISHED' },
      { boatNumber: '101', place: 2, status: 'FINISHED' },
    ]);
  });

  it('resets local scoring state when heat changes', async () => {
    const heatA = makeHeat(21, 'Heat A1', [makeBoat(1, 101, 'Ana')]);
    const heatB = makeHeat(22, 'Heat B1', [makeBoat(2, 201, 'Ivo')]);

    readBoatsByHeat.mockImplementation(async (heatId) => {
      if (heatId === 21) return heatA.boats;
      return heatB.boats;
    });

    const { rerender } = render(
      <ScoringInputComponent heat={heatA} onSubmit={jest.fn()} />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalledWith(21));

    fireEvent.click(screen.getByText('Ana Test'));
    expect(screen.getByText('Sail #101')).toBeInTheDocument();

    rerender(<ScoringInputComponent heat={heatB} onSubmit={jest.fn()} />);

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalledWith(22));

    expect(screen.queryByText('Sail #101')).not.toBeInTheDocument();
  });

  it('reports fetch error when boats cannot be loaded', async () => {
    readBoatsByHeat.mockRejectedValueOnce(new Error('db offline'));

    render(
      <ScoringInputComponent
        heat={makeHeat(23, 'Heat C1', [makeBoat(1, 101, 'Ana')])}
        onSubmit={jest.fn()}
      />,
    );

    await waitFor(() => {
      expect(reportError).toHaveBeenCalledWith(
        'Could not load boats for selected heat.',
        expect.any(Error),
      );
    });
  });

  it('clears valid boats after heat change when next fetch fails', async () => {
    const heatA = makeHeat(31, 'Heat A1', [makeBoat(1, 101, 'Ana')]);
    const heatB = makeHeat(32, 'Heat B1', [makeBoat(2, 201, 'Ivo')]);

    readBoatsByHeat
      .mockResolvedValueOnce(heatA.boats)
      .mockRejectedValueOnce(new Error('fetch failed for heat B'));

    const { rerender } = render(
      <ScoringInputComponent heat={heatA} onSubmit={jest.fn()} />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalledWith(31));

    rerender(<ScoringInputComponent heat={heatB} onSubmit={jest.fn()} />);

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalledWith(32));

    fireEvent.change(screen.getByLabelText('Add sail numbers manually'), {
      target: { value: '101' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add sail number to finish order' }),
    );

    expect(screen.queryByText('Sail #101')).not.toBeInTheDocument();
    // Said under the typing box, in the page, until the next entry.
    expect(
      screen.getByText('Unknown sail numbers.').closest('[role="alert"]'),
    ).toHaveTextContent(
      'Unknown sail numbers. Not in Heat B1: 101. Check the list on the left.',
    );
  });

  it('submits displacing penalties in strict SHRS 5.3 order', async () => {
    const boats = [
      makeBoat(1, 101, 'Ana'),
      makeBoat(2, 102, 'Ivo'),
      makeBoat(3, 103, 'Mia'),
      makeBoat(4, 104, 'Luka'),
    ];
    readBoatsByHeat.mockResolvedValueOnce(boats);
    const onSubmit = jest.fn();

    render(
      <ScoringInputComponent
        heat={makeHeat(33, 'Heat C2', boats)}
        onSubmit={onSubmit}
      />,
    );

    await waitFor(() => expect(readBoatsByHeat).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Ana Test'));
    fireEvent.change(screen.getByLabelText('Penalty for sail 104'), {
      target: { value: 'DSQ' },
    });
    fireEvent.change(screen.getByLabelText('Penalty for sail 103'), {
      target: { value: 'DNF' },
    });
    fireEvent.change(screen.getByLabelText('Penalty for sail 102'), {
      target: { value: 'DNS' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit scores' }));

    expect(onSubmit).toHaveBeenCalledWith([
      {
        boatNumber: '101',
        place: 1,
        status: 'FINISHED',
      },
      {
        boatNumber: '103',
        place: 2,
        status: 'DNF',
      },
      {
        boatNumber: '102',
        place: 3,
        status: 'DNS',
      },
      {
        boatNumber: '104',
        place: 4,
        status: 'DSQ',
      },
    ]);
  });
});
