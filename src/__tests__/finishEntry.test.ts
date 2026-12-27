import {
  addFinishers,
  emptyFinishEntry,
  findSubmittedStrangers,
  formatPlaceDisplay,
  hasFinishEntry,
  missingBoatsLine,
  moveFinisher,
  removeFinisher,
  scoringProgress,
  setBoatPenalty,
  stillMissingBoats,
  toggleTie,
} from '../renderer/utils/finishEntry';
import { buildPlaceNumbers, tieKey } from '../renderer/utils/finishOrder';

const HEAT = ['1', '2', '3', '4'];

const entryOf = (...boats: string[]) =>
  addFinishers(emptyFinishEntry(), HEAT, boats);

describe('addFinishers', () => {
  it('adds heat boats in order and ignores strangers and repeats', () => {
    const first = entryOf('3', '1');
    expect(first.boatNumbers).toEqual(['3', '1']);

    const next = addFinishers(first, HEAT, ['1', '9', '2']);
    expect(next.boatNumbers).toEqual(['3', '1', '2']);
  });

  it('matches typed numbers against numeric sail numbers', () => {
    const state = addFinishers(emptyFinishEntry(), [101, 102], ['101']);
    expect(state.boatNumbers).toEqual(['101']);
  });

  it('returns the same state when nothing is added', () => {
    const state = entryOf('1');
    expect(addFinishers(state, HEAT, ['1', '9'])).toBe(state);
  });

  it('keeps penalised boats after the finishers', () => {
    let state = setBoatPenalty(entryOf('1', '2'), '1', 'DNF');
    state = addFinishers(state, HEAT, ['3']);
    expect(state.boatNumbers).toEqual(['2', '3', '1']);
  });
});

describe('setBoatPenalty', () => {
  it('adds a boat that was not in the order, and clearing removes it again', () => {
    const withPenalty = setBoatPenalty(entryOf('1'), '4', 'DNS');
    expect(withPenalty.boatNumbers).toEqual(['1', '4']);
    expect(withPenalty.penalties).toEqual({ 4: 'DNS' });

    const cleared = setBoatPenalty(withPenalty, '4', '');
    expect(cleared.boatNumbers).toEqual(['1']);
    expect(cleared.penalties).toEqual({});
  });

  it('keeps a boat that was added as a finisher when its penalty is cleared', () => {
    const state = setBoatPenalty(
      setBoatPenalty(entryOf('1', '2'), '2', 'DNF'),
      '2',
      '',
    );
    expect(state.boatNumbers).toEqual(['1', '2']);
  });

  it('keeps a boat that was removed and then typed in again', () => {
    // The penalty alone added boat 4; removing it and adding it as a finisher
    // makes it an explicit entry, so clearing a later penalty keeps it.
    let state = setBoatPenalty(entryOf('1'), '4', 'DNS');
    state = removeFinisher(state, 1);
    state = addFinishers(state, HEAT, ['4']);
    state = setBoatPenalty(state, '4', 'DNF');
    state = setBoatPenalty(state, '4', '');
    expect(state.boatNumbers).toEqual(['1', '4']);
  });

  it('drops a tie once either boat takes a displacing penalty', () => {
    let state = entryOf('1', '2', '3');
    state = toggleTie(state, '2', 1);
    expect(state.ties.has(tieKey('2', '1'))).toBe(true);

    state = setBoatPenalty(state, '2', 'DSQ');
    expect(state.ties.size).toBe(0);
  });

  it('keeps the tie for a position-keeping penalty', () => {
    let state = entryOf('1', '2');
    state = toggleTie(state, '2', 1);
    state = setBoatPenalty(state, '2', 'ZFP');
    expect(state.ties.has(tieKey('2', '1'))).toBe(true);
  });
});

describe('removeFinisher', () => {
  it('removes the boat, its penalty and any tie that involved it', () => {
    let state = entryOf('1', '2', '3');
    state = toggleTie(state, '2', 1);
    state = removeFinisher(state, 0);
    expect(state.boatNumbers).toEqual(['2', '3']);
    expect(state.ties.size).toBe(0);
  });

  it('ignores an index outside the order', () => {
    const state = entryOf('1');
    expect(removeFinisher(state, 5)).toBe(state);
  });
});

describe('moveFinisher and toggleTie', () => {
  it('moves a boat and drops a tie the move separated', () => {
    let state = entryOf('1', '2', '3');
    state = toggleTie(state, '2', 1);
    state = moveFinisher(state, 1, 0);
    expect(state.boatNumbers).toEqual(['2', '1', '3']);
    expect(state.ties.size).toBe(0);
  });

  it('ignores an impossible move', () => {
    const state = entryOf('1', '2');
    expect(moveFinisher(state, 0, 0)).toBe(state);
    expect(moveFinisher(state, 0, -1)).toBe(state);
  });

  it('shares a place between tied boats and skips the next one', () => {
    let state = entryOf('1', '2', '3');
    state = toggleTie(state, '2', 1);
    expect(buildPlaceNumbers(state.boatNumbers, state.ties)).toEqual({
      1: 1,
      2: 1,
      3: 3,
    });
    // Toggling again unties.
    state = toggleTie(state, '2', 1);
    expect(state.ties.size).toBe(0);
  });

  it('cannot tie the first boat', () => {
    const state = entryOf('1', '2');
    expect(toggleTie(state, '1', 0)).toBe(state);
  });
});

describe('a boat leaves the middle of a dead heat (RRS A7)', () => {
  // 1, 2 and 3 crossed together, 4 behind them.
  const level = () =>
    toggleTie(toggleTie(entryOf('1', '2', '3', '4'), '2', 1), '3', 2);
  const places = (state: ReturnType<typeof level>) =>
    buildPlaceNumbers(state.boatNumbers, state.ties);

  it('a disqualified boat leaves the others level', () => {
    expect(places(setBoatPenalty(level(), '2', 'DSQ'))).toMatchObject({
      1: 1,
      3: 1,
      4: 3,
    });
  });

  it('two disqualified boats too', () => {
    let state = toggleTie(level(), '4', 3);
    state = setBoatPenalty(state, '2', 'DSQ');
    state = setBoatPenalty(state, '3', 'DSQ');
    expect(places(state)).toMatchObject({ 1: 1, 4: 1 });
  });

  it('a boat taken off the list leaves the others level', () => {
    expect(places(removeFinisher(level(), 1))).toEqual({ 1: 1, 3: 1, 4: 3 });
  });

  it('a boat moved behind them leaves the others level', () => {
    const state = moveFinisher(level(), 1, 3);
    expect(state.boatNumbers).toEqual(['1', '3', '4', '2']);
    expect(places(state)).toEqual({ 1: 1, 3: 1, 4: 3, 2: 4 });
  });

  it('a move that changes nothing keeps the block', () => {
    // The last finisher moved down: the boat with a code stays behind her.
    let state = setBoatPenalty(level(), '4', 'DNF');
    state = moveFinisher(state, 2, 3);
    expect(places(state)).toMatchObject({ 1: 1, 2: 1, 3: 1 });
  });

  it.each(['1', '2', '3'])(
    'a code given to %s by mistake and cleared changes nothing',
    (boat) => {
      const back = setBoatPenalty(
        setBoatPenalty(level(), boat, 'DSQ'),
        boat,
        '',
      );
      expect(back.boatNumbers).toEqual(level().boatNumbers);
      expect(back.ties).toEqual(level().ties);
    },
  );

  it.each([
    ['1', '2'],
    ['2', '1'],
  ])('two codes cleared, %s first, change nothing either', (first, second) => {
    let state = setBoatPenalty(level(), '1', 'DSQ');
    state = setBoatPenalty(state, '2', 'DNF');
    state = setBoatPenalty(state, first, '');
    state = setBoatPenalty(state, second, '');
    expect(state.boatNumbers).toEqual(level().boatNumbers);
    expect(state.ties).toEqual(level().ties);
  });

  it('codes given and cleared in any order change nothing', () => {
    let x = 5;
    const rand = () => {
      x = (x * 1103515245 + 12345) % 2147483648;
      return x / 2147483648;
    };
    for (let round = 0; round < 500; round += 1) {
      let state = entryOf('1', '2', '3', '4');
      ['2', '3', '4'].forEach((boat, i) => {
        if (rand() < 0.6) state = toggleTie(state, boat, i + 1);
      });
      const before = state;
      const coded = new Set<string>();
      for (let step = 0; step < 6; step += 1) {
        const boat = HEAT[Math.floor(rand() * 4)];
        const code = coded.has(boat) && rand() < 0.6 ? '' : 'DSQ';
        state = setBoatPenalty(state, boat, code);
        if (code) coded.add(boat);
        else coded.delete(boat);
      }
      coded.forEach((boat) => {
        state = setBoatPenalty(state, boat, '');
      });
      expect(state.boatNumbers).toEqual(before.boatNumbers);
      expect(state.ties).toEqual(before.ties);
    }
  });

  it('a cleared code does not join boats parted in the meantime', () => {
    let state = setBoatPenalty(level(), '2', 'DSQ');
    state = toggleTie(state, '3', 1);
    state = setBoatPenalty(state, '2', '');
    expect(places(state)).toEqual({ 1: 1, 2: 2, 3: 3, 4: 4 });
  });

  it('boats that were not level do not become level', () => {
    let state = toggleTie(entryOf('1', '2', '3'), '2', 1);
    state = setBoatPenalty(state, '2', 'DSQ');
    expect(places(state)).toMatchObject({ 1: 1, 3: 2 });
  });
});

describe('progress and validation', () => {
  it('counts boats with a place or a penalty', () => {
    const state = setBoatPenalty(entryOf('1'), '3', 'DNS');
    expect(scoringProgress(HEAT, state)).toEqual({
      scoredCount: 2,
      totalBoats: 4,
      allScored: false,
      isEmpty: false,
    });
  });

  it('is complete once every boat is scored, and empty without boats', () => {
    expect(scoringProgress(HEAT, entryOf(...HEAT)).allScored).toBe(true);
    expect(scoringProgress([], emptyFinishEntry())).toMatchObject({
      allScored: false,
      isEmpty: true,
    });
  });

  it('finds entered boats that are not in the heat', () => {
    const state = {
      ...entryOf('1'),
      penalties: { 9: 'DNF' },
    };
    expect(findSubmittedStrangers(HEAT, state)).toEqual(['9']);
  });

  it('reports unsubmitted work', () => {
    expect(hasFinishEntry(emptyFinishEntry())).toBe(false);
    expect(hasFinishEntry(entryOf('1'))).toBe(true);
    expect(hasFinishEntry(setBoatPenalty(emptyFinishEntry(), '1', 'DNS'))).toBe(
      true,
    );
  });
});

describe('formatPlaceDisplay', () => {
  it('shows the place, a dash when none', () => {
    expect(formatPlaceDisplay(3, undefined)).toBe('3');
    expect(formatPlaceDisplay(undefined, undefined)).toBe('—');
    expect(formatPlaceDisplay(3, undefined, { placeSuffix: '.' })).toBe('3.');
  });

  it('shows the code alone for a displacing penalty', () => {
    expect(formatPlaceDisplay(5, 'DNF')).toBe('DNF');
  });

  it('keeps the place beside a position-keeping penalty', () => {
    expect(formatPlaceDisplay(2, 'ZFP')).toBe('2 · ZFP');
    expect(formatPlaceDisplay(2, 'ZFP', { sep: ' ', placeSuffix: '.' })).toBe(
      '2. ZFP',
    );
  });
});

describe('stillMissingBoats: the marks a failed submit leaves', () => {
  it('keeps the marked boats that have neither a place nor a penalty', () => {
    expect(stillMissingBoats(['2', '3'], entryOf('1'))).toEqual(['2', '3']);
  });

  it('drops a boat once it has a place', () => {
    expect(stillMissingBoats(['2', '3'], entryOf('1', '3'))).toEqual(['2']);
  });

  it('drops a boat once it has a penalty', () => {
    const state = setBoatPenalty(entryOf('1'), '2', 'DNS');
    expect(stillMissingBoats(['2', '3'], state)).toEqual(['3']);
  });

  it('brings the mark back when the place is taken away again', () => {
    const scored = entryOf('1', '2');
    expect(stillMissingBoats(['2'], scored)).toEqual([]);
    expect(stillMissingBoats(['2'], removeFinisher(scored, 1))).toEqual(['2']);
  });

  it('matches numeric sail numbers against typed ones', () => {
    const state = addFinishers(emptyFinishEntry(), [101, 102], ['101']);
    expect(stillMissingBoats([101, 102], state)).toEqual([102]);
  });
});

describe('missingBoatsLine', () => {
  it('names every missing boat when there are few', () => {
    expect(missingBoatsLine(['102', '103'])).toBe(
      'Still missing: sail 102, sail 103.',
    );
  });

  it('cuts a long list short and says how many more', () => {
    const many = Array.from({ length: 10 }, (_, i) => String(100 + i));
    expect(missingBoatsLine(many)).toBe(
      'Still missing: sail 100, sail 101, sail 102, sail 103, sail 104, sail 105 and 4 more.',
    );
  });
});

describe('a penalty picked by mistake', () => {
  it('cleared, puts the finisher back where she was', () => {
    let state = setBoatPenalty(entryOf('1', '2', '3', '4'), '2', 'DNF');
    expect(state.boatNumbers).toEqual(['1', '3', '4', '2']);
    // Changing the code first does not lose her place either.
    state = setBoatPenalty(state, '2', 'DSQ');
    state = setBoatPenalty(state, '2', '');
    expect(state.boatNumbers).toEqual(['1', '2', '3', '4']);
  });

  const five = ['1', '2', '3', '4', '5'];
  const order = (...codes: [string, string][]) =>
    codes.reduce(
      (state, [boat, code]) => setBoatPenalty(state, boat, code),
      addFinishers(emptyFinishEntry(), five, five),
    );

  it.each([
    ['in the order they were given', ['3', '4']],
    ['the other way round', ['4', '3']],
  ])('two neighbours, cleared %s: both where they were', (_name, cleared) => {
    let state = order(['3', 'DNF'], ['4', 'DNF']);
    expect(state.boatNumbers).toEqual(['1', '2', '5', '3', '4']);
    cleared.forEach((boat) => {
      state = setBoatPenalty(state, boat, '');
    });
    expect(state.boatNumbers).toEqual(five);
  });

  it('a boat ahead of her removed meanwhile: she is still between the same two', () => {
    const state = removeFinisher(order(['3', 'DNF']), 0);
    expect(setBoatPenalty(state, '3', '').boatNumbers).toEqual([
      '2',
      '3',
      '4',
      '5',
    ]);
  });

  it('the finishers moved meanwhile: she stays behind the one she followed', () => {
    // 1 2 4 5 (3 DNF) -> 2 4 5 1
    const state = moveFinisher(order(['3', 'DNF']), 0, 3);
    expect(setBoatPenalty(state, '3', '').boatNumbers).toEqual([
      '2',
      '3',
      '4',
      '5',
      '1',
    ]);
  });

  it('changed to one that keeps the place, too', () => {
    let state = setBoatPenalty(entryOf('1', '2', '3'), '1', 'DNF');
    state = setBoatPenalty(state, '1', 'ZFP');
    expect(state.boatNumbers).toEqual(['1', '2', '3']);
  });
});
