/** What the screens say, for texts that name their buttons (guides, manual). */
import fs from 'fs';
import path from 'path';

const RENDERER = path.join(__dirname, '..', '..', 'renderer');

/** Buttons whose words are not in the screen that draws them. */
const LABELS = ['exports/exportActions.ts', '../shared/textSize.ts'];

/** Every screen's source on one line, without the screens that quote names. */
const screens = [
  ...(fs.readdirSync(RENDERER, { recursive: true }) as string[]).filter(
    (file) =>
      // The hooks ask questions, whose answers are buttons too.
      (file.endsWith('.tsx') || /^hooks[\\/]/.test(file)) &&
      !/QuickGuide|^(guide|manual)[\\/]/.test(file) &&
      fs.statSync(path.join(RENDERER, file)).isFile(),
  ),
  ...LABELS,
]
  .map((file) => fs.readFileSync(path.join(RENDERER, file), 'utf8'))
  .join('\n')
  .replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')
  .replace(/\s+/g, ' ');

/** As the text of an element, or as a label in a string. */
export const isOnAScreen = (name: string): boolean => {
  const text = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(`[>'"}] ?${text} ?[<'"]`).test(screens);
};

/** The [buttons] a text names. */
export const buttonsIn = (text: string): string[] =>
  [...text.matchAll(/\[(.+?)\]/g)].map((match) => match[1]);
