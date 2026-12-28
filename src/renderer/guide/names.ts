import { nameOnScreen } from '../../shared/i18n';

/**
 * What the tutorial, the manual and the quick guide call things: as they are
 * on the screen now, whatever language the text itself is in. [Create heats]
 * is a button and stays in its brackets, to be drawn as one; [[Penalty]] is
 * any other name (a column, a tick box) and goes in as it is.
 */
export default function withScreenNames(text: string): string {
  return text.replace(
    /\[\[(.+?)\]\]|\[(.+?)\]/g,
    (_all, name?: string, button?: string) =>
      name ? nameOnScreen(name) : `[${nameOnScreen(button!)}]`,
  );
}
