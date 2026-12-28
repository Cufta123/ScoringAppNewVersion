import { useSyncExternalStore } from 'react';
import {
  appLanguage,
  onAppLanguage,
  type AppLanguage,
} from '../../shared/i18n/language';

/**
 * The language, and a redraw when it changes. `App` uses it, and everything
 * under it is drawn again; a `memo` component, and a text kept in `useMemo`,
 * must ask for it itself.
 */
export default function useLanguage(): AppLanguage {
  return useSyncExternalStore(onAppLanguage, appLanguage);
}
