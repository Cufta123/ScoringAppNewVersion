import Dialog, { DialogHead } from '../components/shared/Dialog';
import GuideLanguageChoice from '../guide/GuideLanguageChoice';
import { useGuideLanguage, type InBoth } from '../guide/language';
import type { LessonId } from '../../shared/ipc';
import { LESSONS } from './lessons';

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
  const language = useGuideLanguage();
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
            aria-label={button}
            onClick={() => onStart(id)}
          >
            <strong>{button}</strong>
            <span lang={language}>
              {about[language]} ({steps.length} {words.steps})
            </span>
          </button>
        ))}
        <GuideLanguageChoice />
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
