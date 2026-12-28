import { useEffect } from 'react';

/**
 * Ctrl/Cmd+Z takes back the last step of what is being entered on the page. A
 * box with something typed in it keeps the key for its own text, and a dialog
 * for itself.
 */
export default function useUndoKey(undo: () => void, on = true): void {
  useEffect(() => {
    if (!on) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'z' || event.shiftKey || event.altKey) {
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const box = (event.target as Element).closest?.('input');
      if (box?.value) return;
      event.preventDefault();
      undo();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [undo, on]);
}
