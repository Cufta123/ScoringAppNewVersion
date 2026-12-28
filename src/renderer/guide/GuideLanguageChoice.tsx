import {
  GUIDE_LANGUAGES,
  setGuideLanguage,
  useGuideLanguage,
} from './language';

/** English or Croatian, for the tutorial and the manual alike. */
export default function GuideLanguageChoice() {
  const language = useGuideLanguage();
  return (
    <div
      className="guide-language"
      role="group"
      aria-label="Language of the instructions"
    >
      {GUIDE_LANGUAGES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={language === id}
          onClick={() => setGuideLanguage(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
