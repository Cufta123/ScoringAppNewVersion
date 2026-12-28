import { useCallback, useState } from 'react';
import LateEntryDialog from '../components/LateEntryDialog';
import type {
  LateEntryChoice,
  LateEntryQuestion,
} from '../../shared/lateEntry';

interface Asked {
  boat: string;
  sailor: string;
  question: LateEntryQuestion;
  answer: (choice: LateEntryChoice | null) => void;
}

/** What was agreed, for the message after she is entered. */
export function lateEntryMessage(
  { heats, round, noRoom }: LateEntryQuestion,
  choice: LateEntryChoice,
): string {
  const heat = heats.find((open) => open.heat_id === choice.heatId);
  if (heat) {
    return round === null
      ? `She sails from race ${heat.nextRace} on.`
      : `She sails in ${heat.heat_name}.`;
  }
  if (noRoom) return 'She has no heat until the Final Series.';
  return `She gets a heat when you create round ${(round ?? 0) + 1}, or start the Final Series.`;
}

/**
 * Asks what a boat entered after a race scores and where she sails. `ask`
 * resolves with the choice, or null when it was cancelled; `dialog` is the
 * open question, to be rendered by the page.
 */
export default function useLateEntryQuestion() {
  const [asked, setAsked] = useState<Asked | null>(null);
  const ask = useCallback(
    (boat: string, sailor: string, question: LateEntryQuestion) =>
      new Promise<LateEntryChoice | null>((resolve) => {
        setAsked({
          boat,
          sailor,
          question,
          answer: (choice) => {
            setAsked(null);
            resolve(choice);
          },
        });
      }),
    [],
  );
  const dialog = asked && (
    <LateEntryDialog
      boat={asked.boat}
      sailor={asked.sailor}
      question={asked.question}
      onAnswer={asked.answer}
      onCancel={() => asked.answer(null)}
    />
  );
  return { ask, dialog };
}
