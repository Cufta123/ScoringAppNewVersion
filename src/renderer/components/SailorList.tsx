import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Flag from 'react-world-flags';
import { getFlagCode } from '../utils/leaderboardUtils';
import { toSubgroupLabel } from '../../shared/subgroups';
import { confirmAction, reportSuccess } from '../utils/userFeedback';
import { queries, useReportQueryError } from '../api/queries';
import LoadingState from './shared/LoadingState';
import SailorEditDialog from './SailorEditDialog';
import isLookedFor from '../utils/findBoat';
import { sailorFullName } from '../utils/sailorName';

// Numeric-aware, case-insensitive comparison so "Sail №" sorts 9, 10, 100
// (sail numbers are stored as TEXT) instead of lexicographically.
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

/** From so many boats on, looking down the list is slower than typing. */
const FIND_FROM = 10;

type SortDirection = 'asc' | 'desc';

interface SortThProps {
  col: string;
  label: string;
  sortCriteria: string;
  sortDirection: SortDirection;
  onSort: (col: string) => void;
}

function SortTh({
  col,
  label,
  sortCriteria,
  sortDirection,
  onSort,
}: SortThProps) {
  return (
    <th scope="col" className="sortable" onClick={() => onSort(col)}>
      {label}{' '}
      {sortCriteria === col ? (
        <i
          className={`fa fa-sort-${sortDirection === 'asc' ? 'up' : 'down'}`}
        />
      ) : (
        <i className="fa fa-sort" />
      )}
    </th>
  );
}

/** A boat+sailor row as assembled by EventPage and rendered in this list. */
export interface SailorListSailor {
  boat_id: number;
  country: string;
  sail_number: number | string;
  model: string;
  /** The sailor is LEFT JOINed: a boat entered without one has no name. */
  name: string | null;
  surname: string | null;
  club: string;
  category: string;
  [key: string]: unknown;
}

interface SailorListProps {
  /** The event whose entries these are. */
  eventId?: number;
  sailors: SailorListSailor[];
  /** Resolves true when the boat was removed (false/void: it was not). */
  onRemoveBoat: (boatId: number) => boolean | void | Promise<boolean | void>;
  /** False once a race is scored: the entry list is fixed (WTH instead). */
  canRemove?: boolean;
  headerActions?: React.ReactNode;
  /** True while the parent is still fetching boats — distinguishes "loading"
   * from a genuinely empty list so we don't flash "No sailors registered". */
  loading?: boolean;
}

function SailorList({
  eventId = undefined,
  sailors,
  onRemoveBoat,
  canRemove = true,
  headerActions = null,
  loading = false,
}: SailorListProps) {
  const [sortCriteria, setSortCriteria] = useState('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [typed, setTyped] = useState('');
  const [editingSailorId, setEditingSailorId] = useState<number | null>(null);
  const categoriesQuery = useQuery(queries.categories());
  useReportQueryError(
    categoriesQuery,
    'Could not load the list of subgroups, so a subgroup cannot be changed. Close the app and open it again.',
  );
  const categories = categoriesQuery.data ?? [];

  const handleSort = (col: string) => {
    if (col === sortCriteria) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCriteria(col);
      setSortDirection('asc');
    }
  };

  // Subgroup is displayed via its label, so sort by the label the user sees
  // rather than the raw stored category code.
  const sortedSailors = useMemo(() => {
    const sortValue = (sailor: SailorListSailor): unknown =>
      sortCriteria === 'category'
        ? toSubgroupLabel(sailor.category) || sailor.category || ''
        : sailor[sortCriteria];
    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...sailors].sort(
      (a, b) =>
        collator.compare(
          String(sortValue(a) ?? ''),
          String(sortValue(b) ?? ''),
        ) * dir,
    );
  }, [sailors, sortCriteria, sortDirection]);

  const canFind = sailors.length >= FIND_FROM;
  const shownSailors = canFind
    ? sortedSailors.filter((sailor) => isLookedFor(sailor, typed))
    : sortedSailors;

  // Always the boat as saved now, so a refresh while the dialog is open
  // (another window, an import) cannot leave it editing a stale copy.
  const editingSailor =
    editingSailorId == null
      ? null
      : (sailors.find((row) => row.boat_id === editingSailorId) ?? null);

  const handleRemoveWithConfirm = async (sailor: SailorListSailor) => {
    const confirmed = await confirmAction(
      `Remove boat ${sailor.sail_number} (${sailorFullName(sailor)}) from this event?`,
      'Remove boat',
      { confirmLabel: 'Remove boat', confirmClassName: 'btn-danger' },
    );

    if (!confirmed) return;

    // Only confirm what happened: the parent refuses after a race is scored
    // and reports a failure itself.
    const removed = await onRemoveBoat(sailor.boat_id);
    if (removed === true) reportSuccess('Boat removed from the event');
  };

  return (
    <div>
      <div className="sailor-list-header">
        <h2>
          <i className="fa fa-users" aria-hidden="true" />
          Registered Boats &amp; Sailors
          {sailors.length > 0 && (
            <span className="pill sailor-list-count">{sailors.length}</span>
          )}
          {/* Not a problem, so not an amber warning: one quiet line. */}
          {!canRemove && (
            <span className="sailor-list-closed">
              Entries are closed: a race has been scored.
            </span>
          )}
        </h2>
        <div className="list-header-actions">
          {canFind && (
            <label className="find-field" htmlFor="find-boat">
              Find a boat
              <input
                id="find-boat"
                type="search"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="Sail number, name or club"
              />
            </label>
          )}
          {headerActions}
        </div>
      </div>
      {sailors.length === 0 && loading && (
        <LoadingState label="Loading boats…" />
      )}
      {sailors.length === 0 && !loading && (
        <div className="notice">
          <i className="fa fa-circle-info" aria-hidden="true" />
          <p>
            No sailors registered yet. Use <strong>Add Sailors</strong> above to
            add them one by one, or import a whole list from an Excel or CSV
            file.
          </p>
        </div>
      )}
      {sailors.length > 0 && shownSailors.length === 0 && (
        <div className="notice" role="status">
          <i className="fa fa-circle-info" aria-hidden="true" />
          <div>
            <p>
              No boat here matches “{typed.trim()}”. All {sailors.length} are
              still entered.
            </p>
            <div className="notice-actions">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setTyped('')}
              >
                Show all boats
              </button>
            </div>
          </div>
        </div>
      )}
      {shownSailors.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <SortTh
                col="country"
                label="Country"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortTh
                col="sail_number"
                label="Sail №"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortTh
                col="model"
                label="Model"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortTh
                col="name"
                label="Skipper"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortTh
                col="club"
                label="Club"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortTh
                col="category"
                label="Subgroup"
                sortCriteria={sortCriteria}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shownSailors.map((sailor) => (
              <tr
                key={`${sailor.boat_id}-${sailor.sail_number}`}
                className={
                  editingSailorId === sailor.boat_id ? 'row-editing' : undefined
                }
              >
                <td>
                  <div className="entry-country">
                    <Flag code={getFlagCode(sailor.country)} />
                    <span>{sailor.country}</span>
                  </div>
                </td>
                <td className="entry-sail">{sailor.sail_number}</td>
                <td>{sailor.model}</td>
                <td>{sailorFullName(sailor)}</td>
                <td>{sailor.club}</td>
                <td>{toSubgroupLabel(sailor.category) || sailor.category}</td>
                <td>
                  <div className="icon-container">
                    <button
                      type="button"
                      className="icon-action-btn"
                      aria-label={`Edit ${sailorFullName(sailor)}`}
                      title="Edit sailor and boat"
                      onClick={() => setEditingSailorId(sailor.boat_id)}
                    >
                      <i className="fa fa-pencil" aria-hidden="true" />
                    </button>
                    {canRemove && (
                      <button
                        type="button"
                        className="icon-action-btn btn-icon-danger"
                        aria-label={`Remove boat ${sailor.sail_number} from event`}
                        title="Remove boat from event"
                        onClick={() => handleRemoveWithConfirm(sailor)}
                      >
                        <i className="fa fa-trash" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editingSailor && (
        <SailorEditDialog
          key={editingSailor.boat_id}
          sailor={editingSailor}
          eventSailors={sailors}
          categories={categories}
          eventId={eventId}
          onClose={() => setEditingSailorId(null)}
        />
      )}
    </div>
  );
}

export default SailorList;
