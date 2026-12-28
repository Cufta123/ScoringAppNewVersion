/** @jest-environment jsdom */
import { LESSONS } from '../renderer/tutorial/lessons';
import { finishOrder, type PracticeNow } from '../renderer/tutorial/steps';
import { buttonsIn, isOnAScreen } from './helpers/screenWords';

const boat = (boat_id: number, sail_number: string) => ({
  boat_id,
  sail_number,
  name: 'A',
  surname: 'B',
});
const now = {
  page: 'scoring',
  entries: [boat(1, '7'), boat(2, '18'), boat(3, '25'), boat(9, '3')],
  startedWith: new Set([1, 2, 3]),
  hasHeats: true,
  status: null,
} as unknown as PracticeNow;

const STEPS = Object.values(LESSONS).flatMap((lesson) => lesson.steps);

const textOf = (step: (typeof STEPS)[number], language: 'en' | 'hr') => {
  const text = step.text[language];
  return typeof text === 'string' ? text : text(now);
};

/** Named with the heat, or in a list the screen draws. */
const DRAWN = ['Score Heat A1', 'Undo last change', 'Create round 2'];

const namesRealButtons = (step: (typeof STEPS)[number]) => {
  const buttons = buttonsIn(textOf(step, 'en'));
  expect(buttonsIn(textOf(step, 'hr'))).toEqual(buttons);
  const unknown = buttons.filter(
    (name) => !DRAWN.includes(name) && !isOnAScreen(name),
  );
  expect(unknown).toEqual([]);
};

it.each(STEPS.map((step) => [step.id, step] as const))(
  'step "%s" names real buttons, the same in both languages',
  (_id, step) => namesRealButtons(step),
);

it('gives every step to do something to press, or a page to read', () => {
  STEPS.forEach((step) => {
    const isToDo = Boolean(step.deeds ?? step.isDone);
    expect([step.id, Boolean(step.acts)]).toEqual([step.id, isToDo]);
  });
});

it('lets every boat finish but the one the user added', () => {
  expect(finishOrder(now)).toBe('25 7 18');
});

describe('while a heat is being scored', () => {
  beforeEach(() => {
    // jsdom draws nothing; to the tutorial, what has no box is not shown.
    jest
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{}] as unknown as DOMRectList);
    document.body.innerHTML = `
      <div class="scoring-layout"><table class="scoring-table"><tbody>
        ${['4', '9', '12', '18']
          .map(
            (sail, i) =>
              `<tr class="${i === 0 ? 'is-added' : ''}"><td>${sail}<b>x</b></td></tr>`,
          )
          .join('')}
      </tbody></table></div>
      <input aria-label="Add sail numbers manually" />
      <button>Submit scores</button>`;
  });
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  const second = LESSONS.heats.steps.find(({ id }) => id === 'second-heat')!;
  const nextAct = () => second.acts!.find((act) => act.find(now));

  it('gives the whole order to type, in both languages', () => {
    expect(textOf(second, 'en')).toContain('**12 4 18 9**');
    expect(textOf(second, 'hr')).toContain('**12 4 18 9**');
    LESSONS.heats.steps.forEach(namesRealButtons);
  });

  it('types for the user only what is missing, and then submits', () => {
    expect(nextAct()?.value?.(now)).toBe('12 18 9');
    document.querySelectorAll('tr').forEach((tr) => {
      tr.className = 'is-added';
    });
    expect(nextAct()?.find(now)?.textContent).toBe('Submit scores');
  });

  it('waits for the boats of a heat that has only just opened', () => {
    document.querySelector('tbody')!.innerHTML = '';
    expect(nextAct()).toBeUndefined();
    expect(textOf(second, 'en')).toContain('[Score Heat A1]');
  });
});
