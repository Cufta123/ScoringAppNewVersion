import { confirmAction } from './userFeedback';

/** Asks before typed changes are thrown away; the safe answer keeps them. */
export default function confirmDiscard(
  question: string,
  {
    title = 'Discard unsaved changes',
    confirmLabel = 'Discard changes',
    cancelLabel = 'Keep editing',
  } = {},
): Promise<boolean> {
  return confirmAction(question, title, {
    confirmLabel,
    cancelLabel,
    confirmClassName: 'btn-danger',
  });
}
