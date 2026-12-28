import { t } from '../../../shared/i18n';

/** From so many boats on, looking down the list is slower than typing. */
export const FIND_FROM = 10;

interface FindBoatFieldProps {
  value: string;
  onChange: (typed: string) => void;
  /** What the list can be searched by. */
  placeholder?: string;
}

/** "Find a boat": the list then shows only the boats `isLookedFor` finds. */
export function FindBoatField({
  value,
  onChange,
  placeholder = t('Sail number, name or club'),
}: FindBoatFieldProps) {
  return (
    <label className="find-field" htmlFor="find-boat">
      {t('Find a boat')}
      <input
        id="find-boat"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

interface NoBoatFoundProps {
  typed: string;
  /** What is true of all the boats not shown: "All 40 are still entered." */
  others: string;
  onShowAll: () => void;
}

/** In place of the list when nothing matches: the boats are not gone. */
export function NoBoatFound({ typed, others, onShowAll }: NoBoatFoundProps) {
  return (
    <div className="notice" role="status">
      <i className="fa fa-circle-info" aria-hidden="true" />
      <div>
        <p>
          {t('No boat here matches “{typed}”.', { typed: typed.trim() })}{' '}
          {others}
        </p>
        <div className="notice-actions">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onShowAll}
          >
            {t('Show all boats')}
          </button>
        </div>
      </div>
    </div>
  );
}
