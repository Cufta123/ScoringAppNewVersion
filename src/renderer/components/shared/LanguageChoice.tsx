import useLanguage from '../../hooks/useLanguage';
import chooseLanguage from '../../utils/chooseLanguage';
import { APP_LANGUAGES } from '../../../shared/i18n/language';
import { t } from '../../../shared/i18n';

/** English or Croatian, for the whole app, seen at once. */
export default function LanguageChoice({
  inMenu = false,
}: {
  /** In a menu the choices are its items, reached with the arrows. */
  inMenu?: boolean;
}) {
  const language = useLanguage();
  return (
    <div className="language-choice" role="group" aria-label={t('Language')}>
      {APP_LANGUAGES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          lang={id}
          role={inMenu ? 'menuitemradio' : undefined}
          aria-checked={inMenu ? language === id : undefined}
          aria-pressed={inMenu ? undefined : language === id}
          tabIndex={inMenu ? -1 : undefined}
          onClick={() => chooseLanguage(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
