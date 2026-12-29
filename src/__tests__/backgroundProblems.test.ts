/** @jest-environment node */
// What goes wrong with nobody waiting for an answer reaches the user: each
// time, in both languages, also when the window is not there yet.
import type { BackgroundProblem } from '../shared/ipc';
import { unexpectedMessage } from '../shared/errors/explainError';
import { isOwnMessage, say } from '../shared/i18n';
import { setAppLanguage } from '../shared/i18n/language';

type Module = typeof import('../main/backgroundProblems');

describe('problems in the background', () => {
  let main: Module;
  let shown: BackgroundProblem[];
  const listen = () => main.windowListens((problem) => shown.push(problem));
  const fail = (error: unknown, once = false) =>
    main.default({
      where: 'a test',
      error,
      title: 'The last change is not in the history yet',
      meaning:
        'The change itself is saved. The app tries again with the next one.',
      once,
    });

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    shown = [];
    jest.isolateModules(() => {
      main = jest.requireActual('../main/backgroundProblems');
    });
  });
  afterEach(() => {
    setAppLanguage('en');
    jest.restoreAllMocks();
  });

  it('are told at once, with what it means, why and what to do', () => {
    listen();
    fail(Object.assign(new Error('x'), { code: 'SQLITE_FULL' }));
    expect(shown).toEqual([
      {
        kind: 'error',
        title: 'The last change is not in the history yet',
        message:
          'The change itself is saved. The app tries again with the next one. The disk is full. Free some space on this computer.',
      },
    ]);
  });

  it('wait for a window that is not there yet, or loads again', () => {
    fail(new TypeError('x'));
    expect(shown).toHaveLength(0);
    listen();
    expect(shown).toHaveLength(1);
    main.windowIsAway();
    fail(new TypeError('y'));
    expect(shown).toHaveLength(1);
    listen();
    expect(shown).toHaveLength(2);
  });

  it('tried again and again are told the first time only', () => {
    listen();
    fail(new Error('x'), true);
    fail(new Error('x'), true);
    expect(shown).toHaveLength(1);
  });

  it.each([
    ['SQLITE_FULL', /Disk je pun/],
    ['EACCES', /ne može pisati u svoju mapu/],
    ['SQLITE_CORRUPT', /sama će otvoriti zadnju sigurnosnu kopiju/],
    ['NOTHING_KNOWN', /Pomoć > Prijavi problem \(oznaka [A-Z0-9]+\)/],
  ])('say the cause %s in Croatian', (code, expected) => {
    setAppLanguage('hr');
    listen();
    fail(Object.assign(new Error('x'), { code }));
    expect(say(shown[0].message)).toMatch(/^Sama promjena je spremljena/);
    expect(say(shown[0].message)).toMatch(expected);
  });

  // The code comes from the clock: one that begins with a digit left its
  // sentence in English, about every fourth time.
  it.each(['K3F9QZ', '7QCFZZ', '123456'])('with the code %s too', (ref) => {
    setAppLanguage('hr');
    [main.causeOf(new Error('x'), ref), unexpectedMessage(ref)].forEach(
      (message) => {
        expect(isOwnMessage(message)).toBe(true);
        expect(say(message)).toContain(
          `Ako se ponovi, javi nam: Pomoć > Prijavi problem (oznaka ${ref}).`,
        );
      },
    );
  });
});
