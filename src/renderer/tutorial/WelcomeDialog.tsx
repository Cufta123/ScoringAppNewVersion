import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import Dialog, { DialogHead } from '../components/shared/Dialog';
import LanguageChoice from '../components/shared/LanguageChoice';
import GuideText from '../guide/GuideText';
import type { InBoth } from '../guide/inBoth';
import useLanguage from '../hooks/useLanguage';
import { queries } from '../api/queries';
import { t } from '../../shared/i18n';

interface Words {
  title: string;
  text: string[];
}

/** On a computer with no event yet. */
const NEW_HERE: InBoth<Words> = {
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

/** On one that comes from an older version: first of all, nothing is lost. */
const FROM_BEFORE: InBoth<Words> = {
  en: {
    title: 'Welcome to the new IOM Regatta Manager',
    text: [
      '**Your events are still here.** The app looks different now and can do more.',
      'Get to know it on a small practice regatta: score a race, correct a result, take a change back and print the results. It takes about five minutes, and your own events are not touched.',
      'No time now? You will find it later under **Help > Tutorial**.',
    ],
  },
  hr: {
    title: 'Dobro došli u novi IOM Regatta Manager',
    text: [
      '**Tvoja natjecanja su i dalje ovdje.** Aplikacija sada izgleda drukčije i može više.',
      'Upoznaj je na maloj regati za vježbu: upiši utrku, ispravi rezultat, vrati promjenu i ispiši poredak. Traje oko pet minuta, a tvoja natjecanja ostaju netaknuta.',
      'Nemaš sada vremena? Kasnije je pod **Pomoć > Vježba**.',
    ],
  },
};

interface WelcomeDialogProps {
  onStart: () => void;
  onLater: () => void;
}

/**
 * The first start of this version (`wasOffered`), on a new computer or on one
 * with events from an older version: the tutorial is offered.
 */
export default function WelcomeDialog({
  onStart,
  onLater,
}: WelcomeDialogProps) {
  const language = useLanguage();
  const startRef = useRef<HTMLButtonElement>(null);
  const events = useQuery(queries.events()).data;
  // Not before the list behind it is there: which words are right hangs on it.
  if (!events) return null;
  const words = (events.length > 0 ? FROM_BEFORE : NEW_HERE)[language];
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
          <p key={text}>
            <GuideText text={text} />
          </p>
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
