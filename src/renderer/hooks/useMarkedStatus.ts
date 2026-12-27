import { useMemo } from 'react';
import type { CommonSettings } from '../exports/commonSettings';

/** The options of a document whose status is said of its content. */
export interface MarkedSettings {
  common: CommonSettings;
  /** The content (`contentMark`) the status was chosen for. */
  statusFor: string;
}

/**
 * "Official" and "Final" are said of the content they were chosen for: after
 * another race, a correction or a late entry the document is provisional
 * again. `mark` is the content's `contentMark`, null while it is being read.
 */
export default function useMarkedStatus<Settings extends MarkedSettings>(
  settings: Settings,
  setSettings: (update: (current: Settings) => Settings) => void,
  mark: string | null,
) {
  const { common, statusFor } = settings;
  const statusEnded =
    mark !== null &&
    common.status !== 'provisional' &&
    statusFor !== '' &&
    statusFor !== mark;
  const shown = useMemo<CommonSettings>(
    () => (statusEnded ? { ...common, status: 'provisional' } : common),
    [common, statusEnded],
  );
  const changeCommon = (update: (current: CommonSettings) => CommonSettings) =>
    setSettings((current) => ({
      ...current,
      // The other options are changed on top of the status shown.
      common: update({ ...current.common, status: shown.status }),
      statusFor: mark ?? current.statusFor,
    }));
  return { common: shown, statusEnded, changeCommon };
}
