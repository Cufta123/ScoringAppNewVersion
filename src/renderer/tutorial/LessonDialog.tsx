import Dialog, { DialogHead } from '../components/shared/Dialog';
import LanguageChoice from '../components/shared/LanguageChoice';
import type { InBoth } from '../guide/inBoth';
import useLanguage from '../hooks/useLanguage';
import type { LessonId } from '../../shared/ipc';
import { LESSONS } from './lessons';
import { t } from '../../shared/i18n';

const WORDS: InBoth<{ title: string; text: string; steps: string }> = {
  en: {
    title: 'What would you like to practise?',
    text: 'You work on a made-up regatta. Your own events are not touched.',
    steps: 'steps',
  },
  hr: {
    title: 'Što želiš vježbati?',
    text: 'Radi se na izmišljenoj regati. Tvoja natjecanja ostaju netaknuta.',
    steps: 'koraka',
  },
};

interface LessonDialogProps {
  onStart: (lesson: LessonId) => void;
  onClose: () => void;
}

/** Help > Tutorial: which lesson. */
export default function LessonDialog({ onStart, onClose }: LessonDialogProps) {
  const language = useLanguage();
  const words = WORDS[language];
  return (
    <Dialog
      title={words.title}
      onClose={onClose}
      className="welcome-dialog"
      header={
        <DialogHead>
          <h3 className="dialog-title">{words.title}</h3>
        </DialogHead>
      }
    >
      <div className="dialog-body dialog-body--message">
        <p>{words.text}</p>
        {Object.values(LESSONS).map(({ id, button, about, steps }) => (
          <button
            key={id}
            type="button"
            className="btn-outline lesson-choice"
            aria-label={t(button)}
            onClick={() => onStart(id)}
          >
            <strong>{t(button)}</strong>
            <span lang={language}>
              {about[language]} ({steps.length} {words.steps})
            </span>
          </button>
        ))}
        <LanguageChoice />
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  );
}
