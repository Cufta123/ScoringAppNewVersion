import type { AppLanguage } from '../../shared/i18n/language';

/** A text of the tutorial or the manual: long ones are written in both. */
export type InBoth<T = string> = Record<AppLanguage, T>;
