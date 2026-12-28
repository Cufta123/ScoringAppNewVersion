import { useEffect, useId, useRef, useState } from 'react';
import Dialog, { DialogHead } from '../components/shared/Dialog';
import LanguageChoice from '../components/shared/LanguageChoice';
import useLanguage from '../hooks/useLanguage';
import { MANUAL, type ManualScreen } from './chapters';
import CODE_WORDS from './codes';
import ManualPrintDialog from './ManualPrintDialog';
import ManualTopicPage from './ManualTopicPage';
import {
  ALL_TOPICS,
  rememberTopic,
  topicFor,
  type TopicPlace,
} from './remembered';
import findTopics from './search';
import './Manual.css';
import { t } from '../../shared/i18n';

const SAYS = {
  en: {
    find: 'Find',
    example: 'e.g. DNF, print, undo',
    contents: 'Contents',
    nothing: 'Nothing found. Try another word.',
    before: 'Previous',
    next: 'Next',
  },
  hr: {
    find: 'Traži',
    example: 'npr. DNF, ispis, vrati',
    contents: 'Sadržaj',
    nothing: 'Nema ničega. Probaj drugu riječ.',
    before: 'Prethodno',
    next: 'Sljedeće',
  },
};

/**
 * The user manual: the contents on the left, one topic on the right. It opens
 * at the chapter of the screen it was opened from.
 */
export default function ManualDialog({
  screen,
  onClose,
}: {
  screen: ManualScreen;
  onClose: () => void;
}) {
  const language = useLanguage();
  const says = SAYS[language];
  const [topicId, setTopicId] = useState(() => topicFor(screen));
  const [looked, setLooked] = useState('');
  const [isPrinting, setPrinting] = useState(false);
  const pageRef = useRef<HTMLElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const findId = useId();
  const selectId = useId();

  const at = ALL_TOPICS.findIndex(({ topic }) => topic.id === topicId);
  const { chapter, topic } = ALL_TOPICS[at];
  const isLooking = looked.trim() !== '';
  const found = isLooking
    ? findTopics(
        looked,
        language,
        CODE_WORDS.map(
          ({ code, says: word }) => `${code} ${word[language]}`,
        ).join(' '),
      )
    : [];

  const open = (id: string) => {
    setTopicId(id);
    rememberTopic(screen, id);
  };
  // A new topic starts at its title, for the eye and for a screen reader.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      openRef.current?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (pageRef.current) pageRef.current.scrollTop = 0;
    pageRef.current
      ?.querySelector<HTMLElement>('.manual-title')
      ?.focus({ preventScroll: true });
  }, [topicId]);

  const topicButton = ({ topic: one }: Pick<TopicPlace, 'topic'>) => (
    <li key={one.id}>
      <button
        ref={one.id === topicId ? openRef : undefined}
        type="button"
        aria-current={one.id === topicId ? 'page' : undefined}
        onClick={() => open(one.id)}
      >
        {one.title[language]}
      </button>
    </li>
  );

  const step = (place: TopicPlace | undefined, way: 'before' | 'next') =>
    place && (
      <button
        type="button"
        className="btn-outline manual-step"
        onClick={() => {
          setLooked('');
          open(place.topic.id);
        }}
      >
        {way === 'before' && (
          <i className="fa fa-chevron-left" aria-hidden="true" />
        )}
        <span>
          <span className="manual-step-way">{says[way]}: </span>
          {place.topic.title[language]}
        </span>
        {way === 'next' && (
          <i className="fa fa-chevron-right" aria-hidden="true" />
        )}
      </button>
    );

  if (isPrinting) {
    return (
      <ManualPrintDialog topicId={topicId} onClose={() => setPrinting(false)} />
    );
  }
  return (
    <Dialog
      title={t('User manual')}
      className="dialog--full manual"
      onClose={onClose}
      initialFocusRef={openRef}
      header={
        <DialogHead>
          <h3 className="dialog-title">{t('User manual')}</h3>
          <div className="manual-tools">
            <label htmlFor={findId}>
              {says.find}
              <input
                id={findId}
                type="search"
                value={looked}
                placeholder={says.example}
                onChange={(event) => setLooked(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && found.length > 0) {
                    open(found[0].topic.id);
                  }
                }}
              />
            </label>
            <LanguageChoice />
          </div>
        </DialogHead>
      }
    >
      <div className="manual-body" lang={language}>
        <nav
          className={`manual-contents${isLooking ? ' is-looking' : ''}`}
          aria-label={says.contents}
        >
          {isLooking ? (
            <>
              <ul>{found.map(topicButton)}</ul>
              {found.length === 0 && <p role="status">{says.nothing}</p>}
            </>
          ) : (
            MANUAL.map((one) => (
              <section key={one.id}>
                <h4>{one.title[language]}</h4>
                <ul>
                  {one.topics.map((inIt) => topicButton({ topic: inIt }))}
                </ul>
              </section>
            ))
          )}
        </nav>
        {/* In a narrow window the contents are this one line. */}
        <div className="manual-contents-line">
          <label htmlFor={selectId}>{says.contents}</label>
          <select
            id={selectId}
            value={topicId}
            onChange={(event) => open(event.target.value)}
          >
            {MANUAL.map((one) => (
              <optgroup key={one.id} label={one.title[language]}>
                {one.topics.map((inIt) => (
                  <option key={inIt.id} value={inIt.id}>
                    {inIt.title[language]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <article ref={pageRef} className="manual-page">
          <p className="manual-chapter">{chapter.title[language]}</p>
          <ManualTopicPage key={topicId} topic={topic} language={language} />
        </article>
      </div>
      <div className="dialog-foot manual-foot">
        {step(ALL_TOPICS[at - 1], 'before')}
        {step(ALL_TOPICS[at + 1], 'next')}
        <button
          type="button"
          className="btn-outline manual-print"
          onClick={() => setPrinting(true)}
        >
          <i className="fa fa-print" aria-hidden="true" /> {t('Print…')}
        </button>
        <button type="button" className="btn-outline" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  );
}
