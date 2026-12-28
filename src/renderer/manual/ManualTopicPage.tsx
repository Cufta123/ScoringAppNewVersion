import type { CSSProperties } from 'react';
import GuideText from '../guide/GuideText';
import type { AppLanguage } from '../../shared/i18n/language';
import { workingCode } from '../constants/penaltyLabels';
import type { ManualTopic } from './chapters';
import CODE_WORDS from './codes';
import PICTURES, { type PictureName } from './pictures';

const SAYS = {
  en: { picture: 'Picture of the screen for:', notes: 'Good to know' },
  hr: { picture: 'Slika ekrana za:', notes: 'Dobro je znati' },
};

/**
 * A picture of the app with a frame and the step's number on what to press.
 * They are drawn here, not in the picture, so they stay sharp at any size.
 */
function Picture({
  name,
  language,
  alt,
}: {
  name: PictureName;
  language: AppLanguage;
  alt: string;
}) {
  const { src, width, height, marks } = PICTURES[language][name];
  return (
    <div
      className="manual-picture"
      style={{ '--picture-width': `${width}px` } as CSSProperties}
    >
      <img src={src} width={width} height={height} alt={alt} />
      {marks.map(({ step, left, top, width: wide, height: high }) => (
        <span
          key={`${step}-${left}-${top}`}
          className="manual-mark"
          aria-hidden="true"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: `${wide}%`,
            height: `${high}%`,
          }}
        >
          <span className="manual-number">{step}</span>
        </span>
      ))}
    </div>
  );
}

/** One topic: its steps, the pictures with the same numbers, and the notes. */
export default function ManualTopicPage({
  topic,
  language,
}: {
  topic: ManualTopic;
  language: AppLanguage;
}) {
  const says = SAYS[language];
  const { title, intro, parts, notes, hasCodes } = topic;
  const hasSteps = parts.length > 0;
  /** The number of the last step before each part. */
  const before = parts.map((_, index) =>
    parts
      .slice(0, index)
      .reduce((count, part) => count + (part.steps?.length ?? 0), 0),
  );
  return (
    <>
      <h4 className="manual-title" tabIndex={-1}>
        {title[language]}
      </h4>
      {intro && (
        <p className="manual-intro">
          <GuideText text={intro[language]} />
        </p>
      )}
      {parts.map((part, index) => (
        <section key={before[index]} className="manual-part">
          <ol start={before[index] + 1}>
            {part.steps?.map((step, at) => (
              <li key={step.en}>
                <span className="manual-number" aria-hidden="true">
                  {before[index] + at + 1}
                </span>
                <span>
                  <GuideText text={step[language]} />
                </span>
              </li>
            ))}
          </ol>
          {part.picture && (
            <Picture
              name={part.picture}
              language={language}
              alt={`${says.picture} ${title[language]}`}
            />
          )}
        </section>
      ))}
      {notes && (
        <section className={hasSteps ? 'manual-notes' : 'manual-list'}>
          {hasSteps && <h5>{says.notes}</h5>}
          <ul>
            {notes.map((note) => (
              <li key={note.en}>
                <GuideText text={note[language]} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasCodes && (
        <dl className="manual-codes">
          {CODE_WORDS.map(({ code, says: meaning }) => (
            <div key={code}>
              <dt>{workingCode(code)}</dt>
              <dd>{meaning[language]}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
