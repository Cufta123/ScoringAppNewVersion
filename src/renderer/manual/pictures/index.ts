/** The pictures of the manual: the app in the language the manual is read in. */
import type { AppLanguage } from '../../../shared/i18n/language';
import en from './en';
import hr from './hr';
import type { ManualPicture } from './picture';

export type PictureName = keyof typeof en;

/** One picture missing in a language does not compile. */
const PICTURES: Record<AppLanguage, Record<PictureName, ManualPicture>> = {
  en,
  hr,
};

export default PICTURES;
