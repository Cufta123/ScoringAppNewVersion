import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { queries } from '../api/queries';
import queryKeys from '../api/queryKeys';
import { reportWarning, toastPosition } from '../utils/userFeedback';
import { USB_PROBLEM_TEXT, USB_RESULTS_SAFE } from '../utils/usbCopyText';
import { t } from '../../shared/i18n';

const TOAST = 'usb-copy-status';

/**
 * Follows the copy on the USB stick while the app runs: what the main process
 * says goes to every place that shows it, and a copy that cannot be made is
 * said once, until it works again.
 */
export default function UsbCopyWatch() {
  const queryClient = useQueryClient();
  const problem = useQuery(queries.usbCopy()).data?.problem ?? null;

  useEffect(
    () =>
      window.electron?.appEvents?.onUsbCopyStatus?.(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.usbCopy() });
      }),
    [queryClient],
  );

  useEffect(() => {
    if (!problem) return undefined;
    const { title, advice } = USB_PROBLEM_TEXT[problem];
    reportWarning(`${USB_RESULTS_SAFE} ${advice}`, title, {
      toastId: TOAST,
      ofPage: true,
    });
    return () => {
      toast.dismiss(TOAST);
    };
  }, [problem]);

  // "It works again" only after it was said that it does not.
  useEffect(() => {
    if (!problem) return undefined;
    return () => {
      const now = queryClient.getQueryData(queries.usbCopy().queryKey);
      if (now?.folder && !now.problem) {
        toast.success(t('The USB stick has everything again.'), {
          position: toastPosition(),
        });
      }
    };
  }, [problem, queryClient]);

  return null;
}
