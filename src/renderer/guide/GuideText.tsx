import { Fragment } from 'react';

/**
 * A text of the tutorial or the manual, written as the quick guide is
 * (exports/quickGuide.ts): **bold**, and [a button of the app] drawn as one.
 * A button keeps its English name in every language: it is what the screen
 * says, and a test looks each one up there.
 */
export default function GuideText({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|\[.+?\])/g).map((part, index) => {
    // The parts of one text never change places.
    const key = `${index}-${part}`;
    if (part.startsWith('**')) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('[')) {
      return (
        <span key={key} className="guide-button">
          {part.slice(1, -1)}
        </span>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}
