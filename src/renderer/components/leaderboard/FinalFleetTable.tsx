/* eslint-disable react/no-array-index-key */
/* eslint-disable no-nested-ternary */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { sumPoints } from 'regatta-core';
import ScoreCell from './ScoreCell';
import ComparePanel from './ComparePanel';
import {
  ExplainableScore,
  FillCell,
  FillHeader,
  GrossTotalCell,
  IdentityCells,
  IdentityHeaders,
  NetCell,
  RaceColumnHeader,
  CompareRow,
  leaderboardRowStyle,
} from './TablePieces';
import {
  FLEET_COLORS,
  grossPointValues,
  hasMixedBoatTypes,
} from '../../utils/leaderboardUtils';
import type {
  CompareInfo,
  LeaderboardEntry,
  RaceChangeHandler,
  Rdg2PickerState,
} from '../../types';

interface FinalFleetTableProps {
  group: string;
  entries: LeaderboardEntry[];
  editMode: boolean;
  compareMode: boolean;
  selectedBoatIds: number[];
  eventLeaderboard: LeaderboardEntry[];
  compareInfo?: CompareInfo | null;
  rdg2Picker?: Rdg2PickerState | null;
  setRdg2Picker: React.Dispatch<React.SetStateAction<Rdg2PickerState | null>>;
  onCompareRowClick: (boatId: number, placementGroup?: string | null) => void;
  onRaceChange: RaceChangeHandler;
  confirmRdg2: () => void;
  getFlagCode: (iocCode: string) => string;
  /** Opens the score explanation; omitted while editing or comparing. */
  onExplain?: (entry: LeaderboardEntry) => void;
}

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
  onExplain = undefined,
}: FinalFleetTableProps) {
  const [showTotals, setShowTotals] = useState(false);
  const scrollBox = useRef<HTMLDivElement>(null);

  // The final races come after all the qualifying ones, which cannot be edited
  // here: on a small screen "Edit Final" opened no field in sight. Bring F1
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
          <h3>{group} Fleet</h3>
          <label htmlFor={`${group}-show-totals`}>
            <input
              id={`${group}-show-totals`}
              type="checkbox"
              checked={showTotals}
              onChange={(e) => setShowTotals(e.target.checked)}
            />
            Show Totals
          </label>
        </div>

        <div className="leaderboard-scroll" ref={scrollBox}>
          <table
            className={`data-table lb-table${editMode ? ' is-editing' : ''}`}
          >
            <thead>
              <tr>
                <IdentityHeaders showType={showType} />

                <th
                  scope="col"
                  className="lb-total"
                  title="Total: all race points added up, before any score is excluded (SHRS 5.4)."
                >
                  Total
                </th>

                <th
                  scope="col"
                  className="lb-net"
                  title="Net: qualifying plus final series points after excluded scores (SHRS 5.4, 5.5). This decides the ranking."
                >
                  Net
                </th>

                {/* Qualifying race headers */}
                {Array.from({ length: qualRaceCount }, (_, i) => {
                  const colQRaceId = eventLeaderboard[0]?.race_ids?.[i];
                  const colQIsShared =
                    compareMode &&
                    selectedBoatIds.length === 2 &&
                    colQRaceId != null &&
                    (compareInfo?.sharedQualIds?.has(colQRaceId) ?? false);
                  return (
                    <RaceColumnHeader
                      key={`qh-r${i + 1}`}
                      label={`Q${i + 1}`}
                      shared={colQIsShared}
                    />
                  );
                })}

                {/* Qualifying total */}
                {qualRaceCount > 0 && showTotals && (
                  <th scope="col" className="lb-subtotal">
                    Q-Tot
                  </th>
                )}

                {/* Final race headers */}
                {Array.from({ length: finalRaceCount }, (_, i) => {
                  const colFRaceId = entries[0]?.race_ids?.[i];
                  const colFIsShared =
                    compareMode &&
                    selectedBoatIds.length === 2 &&
                    colFRaceId != null &&
                    (compareInfo?.sharedIds?.has(colFRaceId) ?? false);
                  return (
                    <RaceColumnHeader
                      key={`fh-r${i + 1}`}
                      label={`F${i + 1}`}
                      shared={colFIsShared}
                    />
                  );
                })}

                {/* Final total */}
                {finalRaceCount > 0 && showTotals && (
                  <th scope="col" className="lb-subtotal">
                    F-Tot
                  </th>
                )}
                <FillHeader />
              </tr>
            </thead>

            <tbody>
              {entries.map((entry, index) => {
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
                      const qRace = qualifyingEntry?.races?.[ri];
                      const qStatus =
                        qualifyingEntry?.race_statuses?.[ri] || 'FINISHED';
                      const qRaceId = qualifyingEntry?.race_ids?.[ri];
                      const qIsShared =
                        compareMode &&
                        selectedBoatIds.includes(entry.boat_id) &&
                        qRaceId != null &&
                        (compareInfo?.sharedQualIds?.has(qRaceId) ?? false);

                      return (
                        <ScoreCell
                          key={`q-cell-${ri}`}
                          race={qRace ?? '–'}
                          raceStatus={qStatus}
                          raceIndex={ri}
                          boatId={entry.boat_id}
                          entry={qualifyingEntry || entry}
                          editMode={editMode}
                          isEditable={false}
                          isShared={qIsShared}
                          cellClassName={`lb-qual${ri === 0 ? ' lb-series-start' : ''}`}
                          onRaceChange={onRaceChange}
                          rdg2Picker={rdg2Picker}
                          setRdg2Picker={setRdg2Picker}
                          confirmRdg2={confirmRdg2}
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
                    {entry.races?.map((race, raceIndex) => {
                      const raceStatus =
                        entry.race_statuses?.[raceIndex] || 'FINISHED';
                      const fRaceId = entry.race_ids?.[raceIndex];
                      const isShared =
                        compareMode &&
                        selectedBoatIds.includes(entry.boat_id) &&
                        fRaceId != null &&
                        (compareInfo?.sharedIds?.has(fRaceId) ?? false);
                      return (
                        <ScoreCell
                          key={`f-cell-${entry.boat_id}-${raceIndex}`}
                          race={race}
                          raceStatus={raceStatus}
                          raceIndex={raceIndex}
                          boatId={entry.boat_id}
                          entry={entry}
                          editMode={editMode}
                          isEditable
                          isShared={isShared}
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
