import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usbCopyDB } from '../api/db';
import { queries } from '../api/queries';
import queryKeys from '../api/queryKeys';
import { USB_COPY_OFF, type UsbCopyStatus } from '../../shared/usbCopy';
import { reportError } from '../utils/userFeedback';
import useExclusiveAction from './useExclusiveAction';

/** The copy on the USB stick: how it stands, and what can be done with it. */
export default function useUsbCopy() {
  const queryClient = useQueryClient();
  const status = useQuery(queries.usbCopy()).data ?? USB_COPY_OFF;
  const { busy, runExclusive } = useExclusiveAction();

  const run = useCallback(
    (action: () => Promise<UsbCopyStatus>, failed: string) =>
      runExclusive(async () => {
        try {
          const next = await action();
          queryClient.setQueryData(queryKeys.usbCopy(), next);
        } catch (error) {
          reportError(failed, error);
        }
      }),
    [queryClient, runExclusive],
  );

  return {
    status,
    busy,
    choose: () =>
      run(() => usbCopyDB.chooseUsbCopyFolder(), 'Could not use that folder.'),
    copyNow: () =>
      run(() => usbCopyDB.copyToUsbNow(), 'Could not make the copy.'),
    stop: () =>
      run(() => usbCopyDB.stopUsbCopy(), 'Could not stop the copying.'),
  };
}
