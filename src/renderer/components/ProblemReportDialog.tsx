import React, { useRef, useState } from 'react';
import Dialog, { DialogCloseButton, DialogHead } from './shared/Dialog';
import FormField from './shared/FormField';
import SubmitButton from './shared/SubmitButton';
import useFormFields from '../hooks/useFormFields';
import { problemReportDB } from '../api/db';
import { describeError } from '../utils/userFeedback';
import confirmDiscard from '../utils/confirmDiscard';
import { localDateTimeValue } from '../utils/problemReport';
import {
  APP_AREAS,
  FIELD_MAX_CHARS,
  PROBLEM_KINDS,
  SHORT_FIELD_MAX_CHARS,
  areaForRoute,
  validateProblemReportForm,
  type ProblemReportForm,
  type ProblemReportIncludes,
  type ProblemReportResult,
} from '../../shared/problemReport';
import { say, t } from '../../shared/i18n';
import T from './shared/T';

interface ProblemReportDialogProps {
  /** The event on screen when the form was opened, if any. */
  eventId: number | null;
  /** The window as it was before the form opened (JPEG data URL), or null. */
  screenshot: string | null;
  /** The page's route when the form was opened ("#/event/Cup"). */
  route: string;
  onClose: () => void;
}

const FIELD_ORDER: (keyof ProblemReportForm)[] = [
  'kind',
  'area',
  'happenedAt',
  'problem',
  'doing',
  'expected',
  'reporterName',
  'reporterContact',
];

const TEXT_FIELDS: (keyof ProblemReportForm)[] = [
  'problem',
  'doing',
  'expected',
  'reporterName',
  'reporterContact',
];

interface IncludeOptionProps {
  id: keyof ProblemReportIncludes;
  checked: boolean;
  disabled?: boolean;
  title: string;
  detail: string;
  onChange: (checked: boolean) => void;
}

function IncludeOption({
  id,
  checked,
  disabled = false,
  title,
  detail,
  onChange,
}: IncludeOptionProps) {
  return (
    <label className="problem-report-include" htmlFor={`pr-include-${id}`}>
      <input
        id={`pr-include-${id}`}
        type="checkbox"
        checked={checked && !disabled}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
    </label>
  );
}

/**
 * Help > Report a problem: what happened, where and when, in the user's
 * words, sent to the developer with the event's data, its history, the error
 * log and a screenshot (each can be left out). Without internet the report
 * is kept and sent later; the user is told which.
 */
export default function ProblemReportDialog({
  eventId,
  screenshot,
  route,
  onClose,
}: ProblemReportDialogProps) {
  const firstFieldRef = useRef<HTMLSelectElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const fields = useFormFields('pr', FIELD_ORDER, () => ({
    kind: '',
    area: areaForRoute(route),
    happenedAt: localDateTimeValue(),
    problem: '',
    doing: '',
    expected: '',
    reporterName: '',
    reporterContact: '',
  }));
  // The two lists only offer what the type allows.
  const form = fields.values as ProblemReportForm;
  const [includes, setIncludes] = useState<ProblemReportIncludes>({
    snapshot: eventId != null,
    history: eventId != null,
    errorLog: true,
    screenshot: screenshot != null,
  });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [result, setResult] = useState<ProblemReportResult | null>(null);

  const typed = TEXT_FIELDS.some((field) => form[field].trim() !== '');

  const requestClose = async () => {
    if (sending) return;
    if (
      !result &&
      typed &&
      !(await confirmDiscard(
        'You have written a report that was not sent. Discard it?',
        {
          title: 'Discard the report',
          confirmLabel: 'Discard report',
          cancelLabel: 'Keep writing',
        },
      ))
    ) {
      return;
    }
    onClose();
  };

  const include = (key: keyof ProblemReportIncludes) => (checked: boolean) =>
    setIncludes((current) => ({ ...current, [key]: checked }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (fields.refuse(validateProblemReportForm(form))) return;
    setSending(true);
    setSendError(null);
    try {
      const answer = await problemReportDB.sendProblemReport({
        form,
        includes: {
          ...includes,
          snapshot: includes.snapshot && eventId != null,
          history: includes.history && eventId != null,
          screenshot: includes.screenshot && screenshot != null,
        },
        context: {
          route,
          eventId,
          windowSize: `${window.innerWidth}x${window.innerHeight}`,
        },
        screenshot: includes.screenshot ? screenshot : null,
      });
      setResult(answer);
      setSending(false);
      // The form is gone; put focus on the one button left.
      setTimeout(() => doneRef.current?.focus(), 0);
    } catch (error) {
      setSending(false);
      setSendError(describeError(error, 'sending a problem report'));
    }
  };

  const noEvent = eventId == null;

  return (
    <Dialog
      title={t('Report a problem')}
      className="dialog--form problem-report-dialog"
      onClose={requestClose}
      dialogRef={fields.formRef}
      initialFocusRef={firstFieldRef}
      header={
        <DialogHead>
          <div className="dialog-head-text">
            <h3 className="dialog-title">
              <i className="fa fa-bug" aria-hidden="true" />{' '}
              {t('Report a problem')}
            </h3>
            <p className="dialog-subtitle">
              {t("Goes straight to the app's developer. No e-mail needed.")}
            </p>
          </div>
          <DialogCloseButton onClose={requestClose} disabled={sending} />
        </DialogHead>
      }
    >
      {result ? (
        <>
          <div className="dialog-body problem-report-done" role="status">
            {result.status === 'sent' ? (
              <>
                <p className="problem-report-done-title">
                  <i className="fa fa-circle-check" aria-hidden="true" />{' '}
                  {t('Report sent. Thank you.')}
                </p>
                <p>
                  {t(
                    'The developer has it with everything needed to look into it.',
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="problem-report-done-title">
                  <i className="fa fa-floppy-disk" aria-hidden="true" />{' '}
                  {t('Report saved, it will be sent later.')}
                </p>
                <p>
                  {t(
                    '{reason} The report is kept on this computer and goes out by itself once the app can reach the internet. You do not need to do anything else.',
                    { reason: result.reason },
                  )}
                </p>
              </>
            )}
            <p>
              <T
                text="Reference: **{code}** (quote it if you talk to the developer about this problem)."
                values={{ code: result.reportId }}
              />
            </p>
          </div>
          <div className="dialog-foot">
            <button
              ref={doneRef}
              type="button"
              className="btn-outline"
              onClick={onClose}
            >
              {t('Close')}
            </button>
          </div>
        </>
      ) : (
        <form className="dialog-form" onSubmit={handleSubmit} noValidate>
          <div className="dialog-body dialog-body--flush">
            <fieldset className="sailor-edit-section" disabled={sending}>
              <legend>
                <i className="fa fa-circle-exclamation" aria-hidden="true" />{' '}
                {t('The problem')}
              </legend>
              <div className="sailor-edit-grid">
                <FormField
                  form={fields}
                  field="kind"
                  label={t('What kind of problem?')}
                >
                  <select ref={firstFieldRef}>
                    <option value="" disabled>
                      {t('Choose…')}
                    </option>
                    {PROBLEM_KINDS.map((kind) => (
                      <option key={kind.value} value={kind.value}>
                        {say(kind.label)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  form={fields}
                  field="area"
                  label={t('Where in the app?')}
                >
                  <select>
                    {APP_AREAS.map((area) => (
                      <option key={area.value} value={area.value}>
                        {say(area.label)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  form={fields}
                  field="happenedAt"
                  label={t('When did it happen?')}
                >
                  <input type="datetime-local" />
                </FormField>
              </div>
              <FormField
                form={fields}
                field="problem"
                label={t('What went wrong?')}
                className="problem-report-text"
              >
                <textarea
                  rows={4}
                  maxLength={FIELD_MAX_CHARS}
                  placeholder={t(
                    'For example: after I saved a DSQ for CRO 12 in Q3, the boats behind her did not move up.',
                  )}
                />
              </FormField>
              <FormField
                form={fields}
                field="doing"
                label={t('What were you doing just before?')}
                optional
                className="problem-report-text"
              >
                <textarea
                  rows={3}
                  maxLength={FIELD_MAX_CHARS}
                  placeholder={t(
                    'The steps, in order: which screen, which buttons, which boats.',
                  )}
                />
              </FormField>
              <FormField
                form={fields}
                field="expected"
                label={t('What did you expect instead?')}
                optional
                className="problem-report-text"
              >
                <textarea rows={2} maxLength={FIELD_MAX_CHARS} />
              </FormField>
            </fieldset>

            <fieldset className="sailor-edit-section" disabled={sending}>
              <legend>
                <i className="fa fa-user" aria-hidden="true" />{' '}
                {t('Who to reply to')}
                <span className="sailor-edit-optional">{t('(optional)')}</span>
              </legend>
              <div className="sailor-edit-grid">
                <FormField
                  form={fields}
                  field="reporterName"
                  label={t('Your name')}
                >
                  <input
                    type="text"
                    autoComplete="name"
                    maxLength={SHORT_FIELD_MAX_CHARS}
                  />
                </FormField>
                <FormField
                  form={fields}
                  field="reporterContact"
                  label={t('Phone or e-mail')}
                >
                  <input
                    type="text"
                    autoComplete="email"
                    maxLength={SHORT_FIELD_MAX_CHARS}
                  />
                </FormField>
              </div>
            </fieldset>

            <fieldset className="sailor-edit-section" disabled={sending}>
              <legend>
                <i className="fa fa-paperclip" aria-hidden="true" />{' '}
                {t('Sent with the report')}
              </legend>
              <div className="problem-report-includes">
                <IncludeOption
                  id="snapshot"
                  checked={includes.snapshot}
                  disabled={noEvent}
                  title={t("This event's data")}
                  detail={
                    noEvent
                      ? t('Open the event first to include it.')
                      : t(
                          'Entries (sailor names, clubs, sail numbers), heats, races, scores and standings.',
                        )
                  }
                  onChange={include('snapshot')}
                />
                <IncludeOption
                  id="history"
                  checked={includes.history}
                  disabled={noEvent}
                  title={t("This event's history")}
                  detail={
                    noEvent
                      ? t('Open the event first to include it.')
                      : t(
                          'Every change made to the event, in order, as in the History window.',
                        )
                  }
                  onChange={include('history')}
                />
                <IncludeOption
                  id="errorLog"
                  checked={includes.errorLog}
                  title={t('The error log')}
                  detail={t(
                    'The technical details behind any error message the app showed.',
                  )}
                  onChange={include('errorLog')}
                />
                <IncludeOption
                  id="screenshot"
                  checked={includes.screenshot}
                  disabled={screenshot == null}
                  title={t(
                    "A picture of the screen and this computer's details",
                  )}
                  detail={
                    screenshot == null
                      ? t('No picture of the screen could be taken.')
                      : t(
                          'The window as it was when you opened this form, the app version, the operating system and the screen size.',
                        )
                  }
                  onChange={include('screenshot')}
                />
                {screenshot && includes.screenshot && (
                  <img
                    className="problem-report-shot"
                    src={screenshot}
                    alt={t('The screen that will be sent')}
                  />
                )}
              </div>
            </fieldset>

            {sendError && (
              <div
                className="notice notice--danger problem-report-send-error"
                role="alert"
              >
                <i className="fa fa-circle-exclamation" aria-hidden="true" />
                <p>{sendError}</p>
              </div>
            )}
          </div>

          <div className="dialog-foot">
            <span className="dialog-hint">
              {t('Without internet the report is kept and sent later.')}
            </span>
            <button
              type="button"
              className="btn-outline"
              onClick={requestClose}
              disabled={sending}
            >
              {t('Cancel')}
            </button>
            <SubmitButton
              busy={sending}
              icon="fa-paper-plane"
              busyLabel={t('Sending…')}
            >
              {t('Send report')}
            </SubmitButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}
