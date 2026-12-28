import { languageDB } from '../api/db';
import {
  appLanguage,
  onAppLanguage,
  setAppLanguage,
  type AppLanguage,
} from '../../shared/i18n/language';
import { reportError } from './userFeedback';

/** Seen at once; the main process keeps it and redraws the system's menu. */
export default async function chooseLanguage(
  language: AppLanguage,
): Promise<void> {
  setAppLanguage(language);
  try {
    await languageDB.setLanguage(language);
  } catch (error) {
    reportError('Could not keep the language.', error);
  }
}

/** Before the first drawing. */
export function startLanguage(): void {
  const markPage = () => {
    document.documentElement.lang = appLanguage();
  };
  onAppLanguage(markPage);
  setAppLanguage(window.electron.language);
  markPage();
}
