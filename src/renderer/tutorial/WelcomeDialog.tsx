import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import Dialog, { DialogHead } from '../components/shared/Dialog';
import LanguageChoice from '../components/shared/LanguageChoice';
import type { InBoth } from '../guide/inBoth';
import useLanguage from '../hooks/useLanguage';
import { queries } from '../api/queries';
import { t } from '../../shared/i18n';

const WORDS: InBoth<{ title: string; text: string[] }> = {
  en: {
    title: 'Welcome to IOM Regatta Manager',
    text: [
      'Learn the app by running a small practice regatta: add a sailor, score a race, correct a result, take a change back and print the results.',
      'It takes about five minutes. Every step says what to press, and nothing you do in it counts.',
    ],
  },
  hr: {
    title: 'Dobro došli u IOM Regatta Manager',
    text: [
      'Aplikaciju ćeš najlakše upoznati na maloj regati za vježbu: dodaj jedriličara, upiši utrku, ispravi rezultat, vrati promjenu i ispiši poredak.',
      'Traje oko pet minuta. Na svakom koraku piše što treba pritisnuti, a ništa od toga se ne računa.',
    ],
  },
};

interface WelcomeDialogProps {
  onStart: () => void;
  onLater: () => void;
}

/** The very first start: before there is any event, the tutorial is offered. */
export default function WelcomeDialog({
  onStart,
  onLater,
}: WelcomeDialogProps) {
  const words = WORDS[useLanguage()];
  const startRef = useRef<HTMLButtonElement>(null);
  const events = useQuery(queries.events()).data;
  // Results from before (a new version of the app) are not a first start.
  if (events?.length !== 0) return null;
  return (
    <Dialog
      title={words.title}
      onClose={onLater}
      onBackdrop={() => {}}
      initialFocusRef={startRef}
      className="welcome-dialog"
      header={
        <DialogHead>
          <h3 className="dialog-title">{words.title}</h3>
        </DialogHead>
      }
    >
      <div className="dialog-body dialog-body--message">
        {words.text.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <LanguageChoice />
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onLater}>
          {t('Not now')}
        </button>
        <button
          ref={startRef}
          type="button"
          className="btn-success"
          onClick={onStart}
        >
          {t('Start the tutorial')}
        </button>
      </div>
    </Dialog>
  );
}
