import { useEffect, useState } from 'react';
import { textSizeDB } from '../api/db';
import { TEXT_SIZES, type TextSizeId } from '../../shared/textSize';
import { reportError } from '../utils/userFeedback';
import { t } from '../../shared/i18n';

/**
 * The three text sizes, in the Help menu. The menu stays open: the change is
 * seen at once, and the next one can be tried.
 */
export default function TextSizeChoice() {
  const [size, setSize] = useState<TextSizeId | null>(null);

  useEffect(() => {
    // It can have changed since with Ctrl + (main/menu.ts).
    const read = async () => {
      try {
        setSize(await textSizeDB.readTextSize());
      } catch {
        // None is marked; choosing one still works.
      }
    };
    read();
  }, []);

  const choose = async (wanted: TextSizeId) => {
    setSize(wanted);
    try {
      await textSizeDB.setTextSize(wanted);
    } catch (error) {
      reportError('Could not keep the text size.', error);
    }
  };

  return (
    <div className="text-size-choice" role="group" aria-label={t('Text size')}>
      <span className="help-menu-item-title">{t('Text size')}</span>
      {TEXT_SIZES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="menuitemradio"
          aria-checked={size === id}
          className={`text-size-option text-size-option--${id}`}
          tabIndex={-1}
          onClick={() => choose(id)}
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
