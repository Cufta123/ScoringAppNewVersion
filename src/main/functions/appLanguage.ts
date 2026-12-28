/**
 * The chosen language, in a small file beside the database: a setting of this
 * computer, not of an event. Until one is chosen the computer's own decides.
 */
import fs from 'fs';
import path from 'path';
import writeWhole from './writeWhole';
import {
  isAppLanguage,
  languageOfComputer,
  setAppLanguage,
  type AppLanguage,
} from '../../shared/i18n/language';

const fileIn = (dataDir: string) => path.join(dataDir, 'language.json');

export function readAppLanguage(dataDir: string, locale: string): AppLanguage {
  try {
    const { language } = JSON.parse(fs.readFileSync(fileIn(dataDir), 'utf8'));
    if (isAppLanguage(language)) return language;
  } catch {
    // Never chosen, or not readable.
  }
  return languageOfComputer(locale);
}

export async function keepAppLanguage(dataDir: string, language: AppLanguage) {
  setAppLanguage(language);
  await writeWhole(fileIn(dataDir), JSON.stringify({ language }));
}
