import { t } from '../../../shared/i18n';

interface SubmitButtonProps {
  /** While the form is being saved: the button is off and says `busyLabel`. */
  busy: boolean;
  busyLabel?: string;
  /** Font Awesome name, e.g. "fa-check". */
  icon: string;
  children: string;
}

/** The green button that sends a form. */
export default function SubmitButton({
  busy,
  busyLabel = t('Saving…'),
  icon,
  children,
}: SubmitButtonProps) {
  return (
    <button type="submit" className="btn-success" disabled={busy}>
      <i
        className={`fa ${busy ? 'fa-spinner fa-spin' : icon}`}
        aria-hidden="true"
      />{' '}
      {busy ? busyLabel : children}
    </button>
  );
}
