import { RDG_TYPES } from '../../utils/leaderboardUtils';
import type { LeaderboardEntry, RdgMeta } from '../../types';
import { sailorFullName } from '../../utils/sailorName';
import { t } from '../../../shared/i18n';

interface RdgLegendProps {
  editableLeaderboard: LeaderboardEntry[];
  rdgMeta: RdgMeta;
  /** Race-column prefix matching the table headers: 'F' in the final series,
   * 'Q' during qualifying. */
  racePrefix?: string;
}

/**
 * Shows a summary of all RDG redress entries currently in the editable
 * leaderboard. Only rendered when edit mode is active and at least one
 * RDG cell exists.
 */
function RdgLegend({
  editableLeaderboard,
  rdgMeta,
  racePrefix = 'Q',
}: RdgLegendProps) {
  const rdgEntries = editableLeaderboard.flatMap((entry) =>
    (entry.race_statuses || [])
      .map((status, ri) => ({ status, ri, entry }))
      .filter(({ status }) => RDG_TYPES.includes(status)),
  );

  if (rdgEntries.length === 0) return null;

  return (
    <div className="notice notice--ok notice--compact rdg-legend">
      <p className="rdg-legend-title">{t('RDG – Redress Legend')}</p>

      {rdgEntries.map(({ status, ri, entry }) => {
        const key = `${entry.boat_id}-${ri}`;
        const meta = rdgMeta[key];
        const score = entry.races?.[ri];
        let desc;
        if (status === 'RDG1') {
          desc = t('Average of all series races');
        } else if (status === 'RDG2') {
          desc = meta?.selectedRaceLabels
            ? t('Average of selected races: {races}', {
                races: meta.selectedRaceLabels.join(', '),
              })
            : t('Average of selected races');
        } else {
          desc = t('Manual entry');
        }

        return (
          <p key={key} className="rdg-legend-row">
            <strong>{status}</strong> {sailorFullName(entry)} — {racePrefix}
            {ri + 1}: {desc} = <strong>{score}</strong>
          </p>
        );
      })}
    </div>
  );
}

export default RdgLegend;
