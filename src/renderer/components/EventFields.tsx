import type { EventFieldsState } from '../hooks/useEventFields';
import AdvancedEventSettings from './AdvancedEventSettings';
import { t } from '../../shared/i18n';

interface EventFieldsProps {
  /** Ids are `<idPrefix>-<field>`. */
  idPrefix: string;
  event: EventFieldsState;
}

const FIELDS = [
  {
    field: 'name',
    label: 'Event name',
    type: 'text',
    placeholder: 'e.g. Spring Regatta 2026',
  },
  {
    field: 'location',
    label: 'Location',
    type: 'text',
    placeholder: 'e.g. Marina Bay',
  },
  { field: 'start', label: 'Start date', type: 'date' },
  { field: 'end', label: 'End date', type: 'date' },
] as const;

/** The fields of an event, of the create form and of the edit form. */
export default function EventFields({ idPrefix, event }: EventFieldsProps) {
  const { texts, setText, settings } = event;
  const toggleId = `${idPrefix}-advanced`;
  return (
    <>
      <div className="form-grid-2">
        {FIELDS.map(({ field, label, type, ...rest }) => {
          const id = `${idPrefix}-${field}`;
          return (
            <div key={field}>
              <label htmlFor={id}>
                {t(label)}

                <input
                  id={id}
                  type={type}
                  placeholder={
                    'placeholder' in rest ? t(rest.placeholder) : undefined
                  }
                  value={texts[field]}
                  min={field === 'end' ? texts.start || undefined : undefined}
                  onChange={(e) => setText(field, e.target.value)}
                  required
                />
              </label>
            </div>
          );
        })}
      </div>
      <label htmlFor={toggleId} className="checkbox-row">
        <input
          id={toggleId}
          type="checkbox"
          checked={settings.advancedEnabled}
          onChange={(e) => settings.setAdvancedEnabled(e.target.checked)}
        />
        {t('Advanced SHRS options')}
      </label>

      <AdvancedEventSettings idPrefix={idPrefix} settings={settings} />
    </>
  );
}
