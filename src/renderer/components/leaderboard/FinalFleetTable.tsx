/* eslint-disable react/no-array-index-key */

import React, { useLayoutEffect, useRef, useState } from 'react';
import { sumPoints } from 'regatta-core';
import ScoreCell, { ReadCell } from './ScoreCell';
import ComparePanel from './ComparePanel';
import {
  ExplainableScore,
  FillCell,
  FillHeader,
  GrossTotalCell,
  IdentityCells,
  IdentityHeaders,
  NetCell,
  RaceHeaders,
  TotalHeaders,
  CompareRow,
  isSharedRace,
  leaderboardRowStyle,
  type LeaderboardTableProps,
  everyBoat,
} from './TablePieces';
import {
  FLEET_COLORS,
  grossPointValues,
  hasMixedBoatTypes,
} from '../../utils/leaderboardUtils';
import type { LeaderboardEntry } from '../../types';
import { t } from '../../../shared/i18n';

interface FinalFleetTableProps extends LeaderboardTableProps {
  group: string;
  entries: LeaderboardEntry[];
  eventLeaderboard: LeaderboardEntry[];
  onCompareRowClick: (boatId: number, placementGroup?: string | null) => void;
}

/** For a boat with no qualifying record: a dash in every qualifying race. */
const NO_RECORD: LeaderboardEntry = {
  boat_id: 0,
  races: [],
  race_points: [],
  race_ids: [],
  race_statuses: [],
  computed_total: null,
};

/**
 * Table for one fleet's final-series results.
 *
 * Columns: identity info | qualifying races (read-only) + Q-Tot | final races
 * (editable) + F-Tot | Overall (SHRS 5.4 combined total).
 */
function FinalFleetTable({
  group,
  entries,
  editMode,
  compareMode,
  selectedBoatIds,
  eventLeaderboard,
  compareInfo = null,
  rdg2Picker = null,
  setRdg2Picker,
  onCompareRowClick,
  onRaceChange,
  confirmRdg2,
  getFlagCode,
  changedCells = undefined,
  isShown = everyBoat,
  onExplain = undefined,
}: FinalFleetTableProps) {
  const [showTotals, setShowTotals] = useState(false);
  const scrollBox = useRef<HTMLDivElement>(null);

  // The final races come after all the qualifying ones, which cannot be edited
  // here: on a small screen "Edit final" opened no field in sight. Bring F1
  // next to the sticky columns, sideways only.
  useLayoutEffect(() => {
    const box = scrollBox.current;
    const firstFinal = box?.querySelector(
      'tbody .lb-series-start:not(.lb-qual)',
    );
    if (!editMode || !box || !firstFinal) return;
    const cell = firstFinal.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    if (cell.right <= view.right) return;
    const sticky = parseFloat(getComputedStyle(box).scrollPaddingLeft) || 0;
    box.scrollLeft += cell.left - view.left - sticky;
  }, [editMode]);

  if (!entries?.length) return null;

  const { sharedIds, sharedQualIds } = (compareMode && compareInfo) || {};

  const fleetAccent = FLEET_COLORS[group] || FLEET_COLORS.General;

  // Derive the column count from the WIDEST boat, not just the top-ranked
  // one. If the first entry happens to have fewer races than the
  // others (e.g. 0 final races yet), keying the header off entries[0] hides
  // every other boat's scores in the missing columns.
  const qualRaceCount = Math.max(
    0,
    ...eventLeaderboard.map((e) => e.races?.length || 0),
  );
  // Decided over the whole event, so every fleet table has the same columns.
  const showType = hasMixedBoatTypes(
    eventLeaderboard.length > 0 ? eventLeaderboard : entries,
  );
  const finalRaceCount = Math.max(
    0,
    ...entries.map((e) => e.races?.length || 0),
  );

  return (
    <div className="lb-section">
      {/* The fleet's colour is a band above the table, as on the printed
          sheet; the heading row is navy like every other table. */}
      <div
        className="lb-frame"
        style={{ '--lb-accent': fleetAccent.thead } as React.CSSProperties}
      >
        <div className="lb-band">
          <h3>{t('{group} Fleet', { group })}</h3>
          <label htmlFor={`${group}-show-totals`}>
            <input
              id={`${group}-show-totals`}
              type="checkbox"
              checked={showTotals}
              onChange={(e) => setShowTotals(e.target.checked)}
            />
            {t('Show totals')}
          </label>
        </div>

        <div className="leaderboard-scroll" ref={scrollBox}>
          <table
            className={`data-table lb-table${editMode ? ' is-editing' : ''}`}
          >
            <thead>
              <tr>
                <IdentityHeaders showType={showType} />

                <TotalHeaders
                  netTitle={t(
                    'Net: qualifying plus final series points after excluded scores (SHRS 5.4, 5.5). This decides the ranking.',
                  )}
                />
                <RaceHeaders
                  series="Q"
                  count={qualRaceCount}
                  raceIds={eventLeaderboard[0]?.race_ids}
                  sharedIds={sharedQualIds}
                />

                {/* Qualifying total */}
                {qualRaceCount > 0 && showTotals && (
                  <th scope="col" className="lb-subtotal">
                    {t('Q-Tot')}
                  </th>
                )}

                <RaceHeaders
                  series="F"
                  count={finalRaceCount}
                  raceIds={entries[0]?.race_ids}
                  sharedIds={sharedIds}
                />

                {/* Final total */}
                {finalRaceCount > 0 && showTotals && (
                  <th scope="col" className="lb-subtotal">
                    {t('F-Tot')}
                  </th>
                )}
                <FillHeader />
              </tr>
            </thead>

            <tbody>
              {entries.map((entry, index) => {
                if (!isShown(entry)) return null;
                const qualifyingEntry = eventLeaderboard.find(
                  (e) => e.boat_id === entry.boat_id,
                );
                const isSelected = selectedBoatIds.includes(entry.boat_id);

                return (
                  <CompareRow
                    key={`boat-${entry.boat_id}-${index}`}
                    compareMode={compareMode}
                    isSelected={isSelected}
                    onPick={() =>
                      onCompareRowClick(entry.boat_id, entry.placement_group)
                    }
                    style={leaderboardRowStyle(index, isSelected, compareMode)}
                  >
                    <IdentityCells
                      rank={entry.overall_rank ?? index + 1}
                      entry={entry}
                      showType={showType}
                      getFlagCode={getFlagCode}
                    />

                    {/* Gross total — sum of all races including discarded */}
                    <GrossTotalCell
                      total={sumPoints([
                        ...grossPointValues(qualifyingEntry),
                        ...grossPointValues(entry),
                      ])}
                    />

                    {/* Net combined total (SHRS 5.4) */}
                    <NetCell>
                      <ExplainableScore
                        value={entry.total_points_combined}
                        entry={entry}
                        onExplain={onExplain}
                      />
                    </NetCell>

                    {/* Qualifying race cells — always read-only */}
                    {Array.from({ length: qualRaceCount }, (_, ri) => {
                      const raceId = qualifyingEntry?.race_ids?.[ri];
                      return (
                        <ReadCell
                          key={`q-cell-${ri}`}
                          raceIndex={ri}
                          entry={qualifyingEntry ?? NO_RECORD}
                          isShared={
                            isSelected && isSharedRace(sharedQualIds, raceId)
                          }
                          cellClassName={`lb-qual${ri === 0 ? ' lb-series-start' : ''}`}
                        />
                      );
                    })}

                    {/* Qualifying total cell */}
                    {qualRaceCount > 0 && showTotals && (
                      <td className="lb-subtotal">
                        {qualifyingEntry?.computed_total ?? '–'}
                      </td>
                    )}

                    {/* Final race cells — editable */}
                    {entry.races?.map((_, raceIndex) => {
                      const fRaceId = entry.race_ids?.[raceIndex];
                      return (
                        <ScoreCell
                          key={`f-cell-${entry.boat_id}-${raceIndex}`}
                          raceIndex={raceIndex}
                          entry={entry}
                          isChanged={changedCells?.has(
                            `${entry.boat_id}-${raceIndex}`,
                          )}
                          editMode={editMode}
                          isShared={
                            isSelected && isSharedRace(sharedIds, fRaceId)
                          }
                          maxPosition={entries.length}
                          cellClassName={
                            raceIndex === 0 ? 'lb-series-start' : ''
                          }
                          onRaceChange={onRaceChange}
                          rdg2Picker={rdg2Picker}
                          setRdg2Picker={setRdg2Picker}
                          confirmRdg2={confirmRdg2}
                          seriesPrefix="F"
                        />
                      );
                    })}

                    {/* Final series total */}
                    {finalRaceCount > 0 && showTotals && (
                      <td className="lb-subtotal">
                        {entry.computed_total ?? '–'}
                      </td>
                    )}
                    <FillCell />
                  </CompareRow>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <ComparePanel
        show={
          compareMode &&
          selectedBoatIds.length > 0 &&
          selectedBoatIds.every((id) => entries.some((e) => e.boat_id === id))
        }
        compareInfo={compareInfo}
        selectedBoatIds={selectedBoatIds}
      />
    </div>
  );
}

export default FinalFleetTable;
