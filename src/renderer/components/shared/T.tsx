import { Fragment } from 'react';
import { t, type ScreenText } from '../../../shared/i18n';
import type { TextValues } from '../../../shared/i18n/fill';

/** Ends a value inside the text, so ** in a name is not taken for a mark. */
const GUARD = '\u2060';

/**
 * A sentence of the screen with **words in bold** in it, in one piece: cut
 * around a <strong>, it cannot be said in another language.
 */
export default function T({
  text,
  values = {},
}: {
  text: ScreenText;
  values?: TextValues;
}) {
  const safe = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === 'string' ? value.replaceAll('*', `*${GUARD}`) : value,
    ]),
  );
  return t(text, safe)
    .split(/(\*\*.+?\*\*)/g)
    .map((part, index) => {
      // The parts of one text never change places.
      const key = `${index}-${part}`;
      const words = part.replaceAll(GUARD, '');
      return part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={key}>{words.slice(2, -2)}</strong>
      ) : (
        <Fragment key={key}>{words}</Fragment>
      );
    });
}
