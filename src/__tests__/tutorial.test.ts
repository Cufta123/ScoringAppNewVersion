/** @jest-environment jsdom */
import {
  TUTORIAL,
  finishOrder,
  type PracticeNow,
} from '../renderer/tutorial/steps';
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
} as unknown as PracticeNow;

const textOf = (step: (typeof TUTORIAL)[number], language: 'en' | 'hr') => {
  const text = step.text[language];
  return typeof text === 'string' ? text : text(now);
};

/** Named with the heat, or in a list the screen draws. */
const DRAWN = ['Score Heat A1', 'Undo last change'];

it.each(TUTORIAL.map((step) => [step.id, step] as const))(
  'step "%s" names real buttons, the same in both languages',
  (_id, step) => {
    const buttons = buttonsIn(textOf(step, 'en'));
    expect(buttonsIn(textOf(step, 'hr'))).toEqual(buttons);
    const unknown = buttons.filter(
      (name) => !DRAWN.includes(name) && !isOnAScreen(name),
    );
    expect(unknown).toEqual([]);
  },
);

it('gives every step to do something to press, or a page to read', () => {
  TUTORIAL.forEach((step) => {
    const isToDo = Boolean(step.deeds ?? step.isDone);
    expect([step.id, Boolean(step.acts)]).toEqual([step.id, isToDo]);
  });
});

it('lets every boat finish but the one the user added', () => {
  expect(finishOrder(now)).toBe('25 7 18');
});
