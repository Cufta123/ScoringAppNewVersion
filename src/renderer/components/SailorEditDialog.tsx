import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Flag from 'react-world-flags';
import Dialog, { DialogCloseButton, DialogHead } from './shared/Dialog';
import FormField from './shared/FormField';
import SubmitButton from './shared/SubmitButton';
import useFormFields from '../hooks/useFormFields';
import IOC_NATIONS from '../constants/iocNations';
import nations from '../utils/nations';
import { getFlagCode } from '../utils/leaderboardUtils';
import { storedSail, typedSail } from '../../shared/boatKeys';
import { SUBGROUP_OPTIONS, toSubgroupLabel } from '../../shared/subgroups';
import { sailorDB } from '../api/db';
import { queries } from '../api/queries';
import { useWrite } from '../api/writes';
import confirmDiscard from '../utils/confirmDiscard';
import { reportError, reportSuccess } from '../utils/userFeedback';
import { sailorFullName } from '../utils/sailorName';
import type { CategoryRow } from '../types';
import type { SailorListSailor } from './SailorList';
import { t } from '../../shared/i18n';

/** The fields the dialog edits, in the order they are asked for. */
const FIELD_ORDER = [
  'name',
  'surname',
  'club',
  'category',
  'sail_number',
  'country',
  'model',
] as const;

/** The boat and its sailor as typed (untrimmed). */
type Draft = Record<(typeof FIELD_ORDER)[number], string>;
type FieldErrors = Partial<Draft>;

const draftOf = (sailor: SailorListSailor): Draft => ({
  name: String(sailor.name ?? ''),
  surname: String(sailor.surname ?? ''),
  club: String(sailor.club ?? ''),
  category: String(sailor.category ?? ''),
  sail_number: String(sailor.sail_number ?? ''),
  country: String(sailor.country ?? ''),
  model: String(sailor.model ?? ''),
});

/** The subgroup as the add form names it: "M — Masters (Veteran)". */
const subgroupLabel = (categoryName: string): string => {
  const option = SUBGROUP_OPTIONS.find(
    (one) => one.categoryName === categoryName.toUpperCase(),
  );
  return option
    ? t(option.label)
    : toSubgroupLabel(categoryName) || categoryName;
};

/** Subgroups in the add form's order; unknown ones after, as stored. */
const subgroupRank = (categoryName: string): number => {
  const at = SUBGROUP_OPTIONS.findIndex(
    (option) => option.categoryName === categoryName.toUpperCase(),
  );
  return at < 0 ? SUBGROUP_OPTIONS.length : at;
};

const sameText = (a: unknown, b: unknown): boolean =>
  String(a ?? '')
    .trim()
    .toUpperCase() ===
  String(b ?? '')
    .trim()
    .toUpperCase();

interface SailorEditDialogProps {
  /** The boat being edited. Mount the dialog only while it is open. */
  sailor: SailorListSailor;
  /** Every boat in the event, to refuse a sail number already in use. */
  eventSailors: SailorListSailor[];
  categories: CategoryRow[];
  /** The event the edit is made in (rows.ts SailorEdit). */
  eventId?: number;
  onClose: () => void;
}

/**
 * Edit one boat and its sailor in a proper form: labelled fields, the country
 * picked from the list with its flag, problems shown next to the field they
 * are about, and typed changes never dropped without asking.
 */
export default function SailorEditDialog({
  sailor,
  eventSailors,
  categories,
  eventId = undefined,
  onClose,
}: SailorEditDialogProps) {
  const firstFieldRef = useRef<HTMLInputElement>(null);
  // The draft starts from the boat as saved when the dialog mounts; the
  // parent keys the dialog by boat, so another boat gets a fresh one.
  const fields = useFormFields('se', FIELD_ORDER, () => draftOf(sailor));
  const draft = fields.values;
  const [saving, setSaving] = useState(false);
  // Club names for the suggestions; the field still takes any new name, so a
  // failed read only leaves the suggestions out.
  const clubsQuery = useQuery(queries.clubs());
  const clubs = useMemo(() => clubsQuery.data ?? [], [clubsQuery.data]);
  // A sailor and her boat are shown in every event she sailed (one record
  // each, AGENTS.md section 10): everything is read again.
  const updateSailor = useWrite(
    (...args: Parameters<typeof sailorDB.updateSailor>) =>
      sailorDB.updateSailor(...args),
    'everything',
  );

  const dirty = useMemo(() => {
    const saved = draftOf(sailor);
    return FIELD_ORDER.some((field) => draft[field] !== saved[field]);
  }, [sailor, draft]);

  const requestClose = async () => {
    if (saving) return;
    if (
      dirty &&
      !(await confirmDiscard(
        'You changed this sailor and have not saved. Discard the changes?',
      ))
    ) {
      return;
    }
    onClose();
  };

  const clubSuggestions = useMemo(() => {
    const { country } = draft;
    const names = new Set<string>();
    // Clubs of the boat's country first, then the rest.
    [...clubs]
      .sort(
        (a, b) =>
          Number(b.country === country) - Number(a.country === country) ||
          a.club_name.localeCompare(b.club_name),
      )
      .forEach((club) => {
        if (club.club_name) names.add(club.club_name);
      });
    return [...names];
  }, [clubs, draft]);

  const validate = (): FieldErrors => {
    const found: FieldErrors = {};
    const required: [keyof Draft, string][] = [
      ['name', 'Enter the first name.'],
      ['surname', 'Enter the surname.'],
      ['club', 'Enter the club.'],
      ['sail_number', 'Enter the sail number.'],
      ['country', 'Pick the country.'],
      ['category', 'Pick the subgroup.'],
    ];
    required.forEach(([field, message]) => {
      if (!draft[field].trim()) found[field] = message;
    });
    if (!found.sail_number && !found.country) {
      const typed = typedSail(draft.sail_number, draft.country);
      if (typed.problem) found.sail_number = typed.problem;
      const clash = eventSailors.find(
        (other) =>
          other.boat_id !== sailor.boat_id &&
          sameText(storedSail(other.sail_number), typed.sail) &&
          sameText(other.country, draft.country),
      );
      if (clash) {
        found.sail_number = `${draft.country.trim().toUpperCase()} ${typed.sail} is already sailed by ${sailorFullName(clash)} in this event.`;
      }
    }
    return found;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (fields.refuse(validate())) return;
    if (!dirty) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const country = draft.country.trim().toUpperCase();
      const result = await updateSailor({
        name: draft.name.trim(),
        surname: draft.surname.trim(),
        category_name: draft.category,
        club_name: draft.club.trim(),
        originalClubName: sailor.club,
        boat_id: sailor.boat_id,
        sail_number: typedSail(draft.sail_number, country).sail,
        country,
        model: draft.model.trim(),
        event_id: eventId,
      });
      if (!result) {
        reportError('Could not save sailor changes.');
        setSaving(false);
        return;
      }
      reportSuccess('Sailor details saved');
      setSaving(false);
      onClose();
    } catch (error) {
      setSaving(false);
      reportError('Could not save sailor changes.', error);
    }
  };

  const countryKnown = Boolean(IOC_NATIONS[draft.country]);
  const sortedCategories = [...categories].sort(
    (a, b) => subgroupRank(a.category_name) - subgroupRank(b.category_name),
  );
  const subgroupKnown = categories.some(
    (category) => category.category_name === draft.category,
  );

  return (
    <Dialog
      title={t('Edit sailor')}
      className="dialog--form sailor-edit-dialog"
      onClose={requestClose}
      dialogRef={fields.formRef}
      initialFocusRef={firstFieldRef}
      header={
        <DialogHead>
          <div className="sailor-edit-identity">
            <Flag
              code={getFlagCode(sailor.country)}
              className="sailor-edit-flag"
              fallback={<span className="sailor-edit-flag" />}
            />
            <div>
              <h3 className="dialog-title">{t('Edit sailor')}</h3>
              <p className="dialog-subtitle">
                {sailor.country} {sailor.sail_number} · {sailorFullName(sailor)}
              </p>
            </div>
          </div>
          <DialogCloseButton onClose={requestClose} disabled={saving} />
        </DialogHead>
      }
    >
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-body dialog-body--flush">
          <fieldset className="sailor-edit-section" disabled={saving}>
            <legend>
              <i className="fa fa-user" aria-hidden="true" /> {t('Sailor')}
            </legend>
            <div className="sailor-edit-grid">
              <FormField form={fields} field="name" label={t('First name')}>
                <input
                  ref={firstFieldRef}
                  type="text"
                  autoComplete="off"
                  inputMode="text"
                />
              </FormField>
              <FormField form={fields} field="surname" label={t('Surname')}>
                <input type="text" autoComplete="off" inputMode="text" />
              </FormField>
              <FormField form={fields} field="club" label={t('Club')}>
                <input
                  type="text"
                  autoComplete="off"
                  inputMode="text"
                  list="se-club-list"
                />
              </FormField>
              <datalist id="se-club-list">
                {clubSuggestions.map((name) => (
                  <option key={name} value={name} aria-label={name} />
                ))}
              </datalist>
              <FormField form={fields} field="category" label={t('Subgroup')}>
                <select>
                  {!subgroupKnown && (
                    <option value={draft.category} disabled={!draft.category}>
                      {draft.category
                        ? subgroupLabel(draft.category)
                        : t('Select subgroup…')}
                    </option>
                  )}
                  {sortedCategories.map((category) => (
                    <option
                      key={category.category_id}
                      value={category.category_name}
                    >
                      {subgroupLabel(category.category_name)}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </fieldset>

          <fieldset className="sailor-edit-section" disabled={saving}>
            <legend>
              <i className="fa fa-sailboat" aria-hidden="true" /> {t('Boat')}
            </legend>
            <div className="sailor-edit-grid sailor-edit-grid--boat">
              <FormField
                form={fields}
                field="sail_number"
                label={t('Sail number')}
              >
                <input type="text" autoComplete="off" inputMode="numeric" />
              </FormField>
              <FormField
                form={fields}
                field="country"
                label={t('Country')}
                before={
                  <Flag
                    code={getFlagCode(draft.country)}
                    className="sailor-edit-flag sailor-edit-flag--small"
                    fallback={
                      <span className="sailor-edit-flag sailor-edit-flag--small" />
                    }
                  />
                }
              >
                <select>
                  {!countryKnown && (
                    <option value={draft.country} disabled={!draft.country}>
                      {draft.country
                        ? t('{country} (not on the list)', {
                            country: draft.country,
                          })
                        : t('Select country…')}
                    </option>
                  )}
                  {nations().map(({ code, name: nation }) => (
                    <option key={code} value={code}>
                      {nation} ({code})
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                form={fields}
                field="model"
                label={t('Boat model')}
                optional
              >
                <input type="text" autoComplete="off" inputMode="text" />
              </FormField>
            </div>
          </fieldset>
        </div>

        <div className="dialog-foot">
          <span className="dialog-hint">
            <kbd>Enter</kbd> {t('saves')} · <kbd>Esc</kbd> {t('cancels')}
          </span>
          <button
            type="button"
            className="btn-outline"
            onClick={requestClose}
            disabled={saving}
          >
            {t('Cancel')}
          </button>
          <SubmitButton busy={saving} icon="fa-check">
            {t('Save changes')}
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}
