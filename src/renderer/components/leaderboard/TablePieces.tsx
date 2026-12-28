import React from 'react';
import Flag from 'react-world-flags';
import type {
  CompareInfo,
  LeaderboardEntry,
  RaceChangeHandler,
  Rdg2PickerState,
} from '../../types';
import { sailorFullName } from '../../utils/sailorName';
import { t } from '../../../shared/i18n';

/**
 * Pieces the qualifying table and the final-fleet table render identically:
 * the identity columns, the Total / Net cells, the race column header and the
 * row style. Only what differs between the tables stays in them.
 */

/** What the qualifying table and the fleet tables both take. */
export interface LeaderboardTableProps {
  editMode: boolean;
  compareMode: boolean;
  selectedBoatIds: number[];
  compareInfo?: CompareInfo | null;
  rdg2Picker?: Rdg2PickerState | null;
  setRdg2Picker: React.Dispatch<React.SetStateAction<Rdg2PickerState | null>>;
  onRaceChange: RaceChangeHandler;
  confirmRdg2: () => void;
  getFlagCode: (iocCode: string) => string;
  /** The results the edit has changed, as `${boatId}-${raceIndex}`. */
  changedCells?: ReadonlySet<string>;
  /** Whether a boat's row is shown ("Find a boat"); all by default. */
  isShown?: (entry: LeaderboardEntry) => boolean;
  /** Opens the score explanation; omitted while editing or comparing. */
  onExplain?: (entry: LeaderboardEntry) => void;
}

/** `isShown` when no boat is looked for. */
export const everyBoat = (): boolean => true;

/** A total that opens "how was this calculated?" when `onExplain` is given. */
export function ExplainableScore({
  value,
  entry,
  onExplain = undefined,
}: {
  value: number | null | undefined;
  entry: LeaderboardEntry;
  onExplain?: (entry: LeaderboardEntry) => void;
}) {
  if (value == null || Number.isNaN(value)) return '–';
  if (!onExplain) return value;
  return (
    <button
      type="button"
      className="score-explain-btn"
      aria-label={t('How {value} points was calculated for sail {boatNumber}', {
        value,
        boatNumber: entry.boat_number ?? '',
      })}
      title={t('How was this calculated?')}
      onClick={(event) => {
        event.stopPropagation();
        onExplain(entry);
      }}
    >
      {value}
    </button>
  );
}

/**
 * Sticky identity columns. Rank, Name and Sail # stay at the left edge while
 * the race columns scroll sideways (a European Championship has 13-16 race
 * columns), so a judge editing a cell always sees whose row it is. Their fixed
 * widths and `left` offsets live in LeaderboardPage.css (`.lb-col-*`). Country
 * sits between Name and Sail # and scrolls away first: Sail # only docks next
 * to Name once it would otherwise leave the screen.
 */
const STICKY_COLUMN_CLASS: Record<string, string> = {
  Rank: 'lb-col-rank',
  Name: 'lb-col-name',
  'Sail #': 'lb-col-sail',
};

/** The Rank, Name, Country, Sail # (and Type) header cells. */
export function IdentityHeaders({ showType }: { showType: boolean }) {
  return (
    <>
      {(
        [
          'Rank',
          'Name',
          'Country',
          'Sail #',
          ...(showType ? (['Type'] as const) : []),
        ] as const
      ).map((h) => (
        <th scope="col" key={h} className={STICKY_COLUMN_CLASS[h]}>
          {t(h)}
        </th>
      ))}
    </>
  );
}

/** Whether the two compared boats sailed this race together. */
export const isSharedRace = (
  sharedIds: Set<string> | undefined,
  raceId: string | null | undefined,
): boolean => raceId != null && (sharedIds?.has(raceId) ?? false);

/** The Total and Net header cells; Net says what it adds up in this table. */
export function TotalHeaders({ netTitle }: { netTitle: string }) {
  return (
    <>
      <th
        scope="col"
        className="lb-total"
        title={t(
          'Total: all race points added up, before any score is excluded (SHRS 5.4).',
        )}
      >
        {t('Total')}
      </th>
      <th scope="col" className="lb-net" title={netTitle}>
        {t('Net')}
      </th>
    </>
  );
}

/**
 * The race column headers of one series ("Q1", "Q2", ...), those of a race
 * the two compared boats sailed together (`sharedIds`) highlighted.
 */
export function RaceHeaders({
  series,
  count,
  raceIds,
  sharedIds,
}: {
  series: 'Q' | 'F';
  count: number;
  raceIds: LeaderboardEntry['race_ids'];
  sharedIds: Set<string> | undefined;
}) {
  return Array.from({ length: count }, (_, i) => {
    const label = `${series}${i + 1}`;
    const shared = isSharedRace(sharedIds, raceIds?.[i]);
    return (
      <th
        key={label}
        scope="col"
        className={`lb-race${shared ? ' is-shared' : ''}`}
        aria-label={shared ? t('{label} shared race', { label }) : label}
        title={shared ? t('Shared race with compared competitor') : undefined}
      >
        {label}
      </th>
    );
  });
}

/**
 * The empty last column of a leaderboard table. It takes the spare width of
 * the page, so every race column keeps one width (the columns used to be
 * stretched unevenly: Q1 92px, Q2 163px). Hidden from assistive technology.
 */
export function FillHeader() {
  return <th className="lb-fill" aria-hidden="true" />;
}
export function FillCell() {
  return <td className="lb-fill" aria-hidden="true" />;
}

/** Rank, Name, Country + flag, Sail # and (when shown) Type cells of a row. */
export function IdentityCells({
  rank,
  entry,
  showType,
  getFlagCode,
}: {
  rank: number;
  entry: LeaderboardEntry;
  showType: boolean;
  getFlagCode: (iocCode: string) => string;
}) {
  return (
    <>
      <td className="lb-col-rank lb-rank">{rank}</td>

      {/* Name (cut with an ellipsis at the fixed column width; full on hover) */}
      <td className="lb-col-name" title={sailorFullName(entry)}>
        {sailorFullName(entry)}
      </td>

      {/* Country + flag */}
      <td>
        <div className="lb-country">
          <Flag code={getFlagCode(entry.country ?? '')} />
          {entry.country}
        </div>
      </td>

      <td className="lb-col-sail">{entry.boat_number}</td>

      {/* Boat type: only when more than one model sails */}
      {showType && <td>{entry.boat_type}</td>}
    </>
  );
}

/** Gross total: all race points added up, discarded ones included. */
export function GrossTotalCell({ total }: { total: number }) {
  return <td data-col="total">{total > 0 ? total : '–'}</td>;
}

/** Net total (SHRS 5.4): the figure that decides the ranking. */
export function NetCell({ children }: { children: React.ReactNode }) {
  return <td data-col="net">{children}</td>;
}

/**
 * One leaderboard body row. While comparing it can be picked with a click, or
 * with Enter / Space when it has the keyboard focus; rows are Tab stops only
 * then (80 stops on a plain table would be noise). Keys pressed on a button
 * inside the row stay with that button.
 */
export function CompareRow({
  compareMode,
  isSelected,
  onPick,
  style,
  children,
}: {
  compareMode: boolean;
  isSelected: boolean;
  onPick: () => void;
  style: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <tr
      className="leaderboard-row"
      style={style}
      onClick={onPick}
      tabIndex={compareMode ? 0 : undefined}
      aria-selected={compareMode ? isSelected : undefined}
      onKeyDown={(event) => {
        if (!compareMode || event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onPick();
        }
      }}
    >
      {children}
    </tr>
  );
}

/**
 * What one body row sets itself (the rest is LeaderboardPage.css): its stripe
 * and, when picked for comparing, its tint and outline.
 */
export const leaderboardRowStyle = (
  index: number,
  isSelected: boolean,
  compareMode: boolean,
): React.CSSProperties => {
  const stripeBackground =
    index % 2 === 0 ? '#fff' : 'var(--surface-2, #f8fbff)';
  return {
    background: isSelected ? 'rgba(42, 157, 143, 0.15)' : stripeBackground,
    // The sticky identity cells cannot be see-through (race cells scroll under
    // them), so they paint the opaque stripe colour plus the selection tint as
    // a layer on top (LeaderboardPage.css `.lb-col-*`).
    '--row-bg': stripeBackground,
    '--row-tint': isSelected ? 'rgba(42, 157, 143, 0.15)' : 'transparent',
    cursor: compareMode ? 'pointer' : 'default',
    // No outline at all when not selected, so the keyboard focus ring from the
    // stylesheet can show.
    outline: isSelected ? '2px solid var(--teal, #2a9d8f)' : undefined,
    outlineOffset: '-2px',
  } as React.CSSProperties;
};
