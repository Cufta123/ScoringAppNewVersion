/**
 * What is wrong with a field, in the language of the app: the browser says it
 * in the language of the computer, which may be the other one.
 */
import { t } from '../../shared/i18n';
import { formatEventDate } from './formatDate';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isField = (target: EventTarget | null): target is Field =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLTextAreaElement;

/** Empty for what the browser is left to say itself. */
const messageFor = (field: Field): string => {
  const { valueMissing, badInput, rangeUnderflow } = field.validity;
  if (badInput) return t('This is not a whole date yet.');
  if (valueMissing) {
    return field instanceof HTMLSelectElement
      ? t('Choose one from the list.')
      : t('Fill this in.');
  }
  if (rangeUnderflow && field instanceof HTMLInputElement) {
    return t('This must be {date} or later.', {
      date: formatEventDate(field.min),
    });
  }
  return '';
};

/** Listens on the whole page. Returns what stops it. */
export default function startFieldMessages(page: Document): () => void {
  const said = new Set<Field>();

  // A field with a message of ours counts as wrong until it is taken away, so
  // that is done before each check of the form, and whenever anything changes.
  const takeAway = () => {
    said.forEach((field) => field.setCustomValidity(''));
    said.clear();
  };
  const say = ({ target }: Event) => {
    if (!isField(target)) return;
    target.setCustomValidity('');
    const message = messageFor(target);
    if (!message) return;
    target.setCustomValidity(message);
    said.add(target);
  };

  page.addEventListener('invalid', say, true);
  page.addEventListener('click', takeAway, true);
  page.addEventListener('input', takeAway, true);
  return () => {
    page.removeEventListener('invalid', say, true);
    page.removeEventListener('click', takeAway, true);
    page.removeEventListener('input', takeAway, true);
  };
}
