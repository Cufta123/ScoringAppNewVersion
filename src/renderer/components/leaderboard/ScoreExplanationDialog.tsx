import React, { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { exactPoints as roundPoints, scoringAbbreviation } from 'regatta-core';
import { queries } from '../../api/queries';
import Dialog, { DialogHead } from '../shared/Dialog';
import type {
  ExplainedRace,
  Reason,
  SeriesBlock,
} from '../../../shared/scoring/explain';
import { describeError } from '../../utils/userFeedback';
import { say, t } from '../../../shared/i18n';

export interface ExplainTarget {
  boatId: number;
  sail: string;
  name: string;
  place?: number | null;
}

interface ScoreExplanationDialogProps {
  eventId: number;
  target: ExplainTarget | null;
  onClose: () => void;
}

function RuleTag({ rule }: { rule: string }) {
  if (!rule) return null;
  return <span className="pill pill--tag explain-rule">{rule}</span>;
}

function ReasonText({ reason }: { reason: Reason }) {
  return (
    <>
      {say(reason.text)} <RuleTag rule={reason.rule} />
    </>
  );
}

const resultOf = (race: ExplainedRace) => {
  if (race.status === 'FINISHED') return String(race.position);
  // The code as RRS A10 records it (a post-race penalty: SCP; redress: RDG).
  const code = scoringAbbreviation(race.status);
  if (['ZFP', 'SCP', 'T1'].includes(race.status)) {
    return `${race.position} ${code}`;
  }
  return code;
};

function SeriesSection({
  title,
  block,
  boatId,
  sail,
}: {
  title: string;
  block: SeriesBlock;
  boatId: number;
  sail: string;
}) {
  const excludedPoints = roundPoints(block.gross - block.total);
  return (
    <section>
      <h4>{t('{title}: {total} points', { title, total: block.total })}</h4>
      {block.races.length === 0 ? (
        <p>{say(block.discards.text)}</p>
      ) : (
        <>
          <table className="data-table data-table--compact explain-table">
            <thead>
              <tr>
                <th scope="col">{t('Race')}</th>
                <th scope="col">{t('Result')}</th>
                <th scope="col">{t('Points')}</th>
                <th scope="col">{t('Why')}</th>
              </tr>
            </thead>
            <tbody>
              {block.races.map((race) => (
                <tr
                  key={race.race_id}
                  className={race.excluded ? 'explain-excluded' : undefined}
                >
                  <th scope="row">{race.label}</th>
                  <td>{resultOf(race)}</td>
                  <td>
                    {race.excluded ? `(${race.points})` : race.points}
                    {race.excluded && (
                      <span className="explain-excluded-tag">
                        {t('excluded')}
                      </span>
                    )}
                  </td>
                  <td>
                    <ReasonText reason={race.reason} />
                    {race.exclusionNote && (
                      <div className="explain-note">
                        <ReasonText reason={race.exclusionNote} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <ReasonText reason={block.discards} />
          </p>
          <p className="explain-sum">
            {block.discards.count > 0
              ? t(
                  'All races {gross} − excluded {excludedPoints} = {total} points.',
                  { gross: block.gross, excludedPoints, total: block.total },
                )
              : t('All races added up: {total} points.', {
                  total: block.total,
                })}
          </p>
        </>
      )}
      {block.ties.length > 0 && (
        <div className="explain-ties">
          <h5>{t('Tied on points')}</h5>
          <ul>
            {block.ties.map((tie) => {
              let outcome = t(
                '{a} and {b} could not be separated, so they share the place.',
                { a: sail, b: tie.sail },
              );
              if (tie.winnerBoatId === String(boatId)) {
                outcome = t('{a} is ranked ahead of {b}.', {
                  a: sail,
                  b: tie.sail,
                });
              } else if (tie.winnerBoatId != null) {
                outcome = t('{a} is ranked ahead of {b}.', {
                  a: tie.sail,
                  b: sail,
                });
              }
              return (
                <li key={tie.boat_id}>
                  {outcome} {say(tie.note)} <RuleTag rule={tie.rule} />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * "How was this score calculated?" for one boat. Everything shown comes from
 * the main process, which explains with the same scoring core that ranks the
 * boats, so the explanation cannot drift from the leaderboard.
 */
function ScoreExplanationDialog({
  eventId,
  target,
  onClose,
}: ScoreExplanationDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // Shown in the dialog itself (it has room for the reason), not as a toast.
  const query = useQuery({
    ...queries.scoreExplanation(eventId, target?.boatId ?? -1),
    enabled: target != null,
  });
  const explanation = query.data ?? null;
  const error = query.isError
    ? describeError(query.error, 'explaining a score')
    : null;

  if (!target) return null;

  const title = t("How {sail}'s score was calculated", {
    sail: target.sail,
  });
  let body: React.ReactNode = <p>{t('Loading…')}</p>;
  if (error) {
    body = (
      <p role="alert">
        {t('Could not explain this score: {error}', { error: say(error) })}
      </p>
    );
  } else if (explanation) {
    body = (
      <>
        {explanation.overall && (
          <section>
            <h4>
              {t('Overall: {points} points', {
                points: explanation.overall.points,
              })}
            </h4>
            <p>
              {say(explanation.overall.text)}{' '}
              <RuleTag rule={explanation.overall.rule} />
            </p>
          </section>
        )}
        {explanation.final && (
          <SeriesSection
            title={t('Final series ({fleet})', {
              fleet: explanation.final.fleet,
            })}
            block={explanation.final}
            boatId={target.boatId}
            sail={target.sail}
          />
        )}
        {explanation.qualifying && (
          <SeriesSection
            title={t('Qualifying series')}
            block={explanation.qualifying}
            boatId={target.boatId}
            sail={target.sail}
          />
        )}
        {!explanation.qualifying && !explanation.final && (
          <p>{t('No races have been scored for this boat yet.')}</p>
        )}
      </>
    );
  }

  return (
    <Dialog
      title={title}
      className="dialog--wide explain-modal"
      onClose={onClose}
      initialFocusRef={closeRef}
      header={
        <DialogHead>
          <div className="dialog-head-text">
            <h3 className="dialog-title">{title}</h3>
            <p className="dialog-subtitle">
              {target.name}
              {target.place != null &&
                ` — ${t('place {place}', { place: target.place })}`}
            </p>
          </div>
        </DialogHead>
      }
    >
      <div className="dialog-body">{body}</div>
      <div className="dialog-foot">
        <button
          ref={closeRef}
          type="button"
          className="btn-outline"
          onClick={onClose}
        >
          {t('Close')}
        </button>
      </div>
    </Dialog>
  );
}

export default ScoreExplanationDialog;
