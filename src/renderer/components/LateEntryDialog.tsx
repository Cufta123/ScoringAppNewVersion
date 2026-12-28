import React, { useRef, useState } from 'react';
import Dialog from './shared/Dialog';
import type {
  LateEntryChoice,
  LateEntryQuestion,
} from '../../shared/lateEntry';
import { t } from '../../shared/i18n';
import T from './shared/T';

interface LateEntryDialogProps {
  /** "CRO 45". */
  boat: string;
  sailor: string;
  question: LateEntryQuestion;
  onAnswer: (choice: LateEntryChoice) => void;
  onCancel: () => void;
}

type Missed = LateEntryChoice['missed']['kind'];

/** "3,5" and "3.5" are the same points; null: not points one can give. */
export function typedPoints(typed: string): number | null {
  const text = typed.trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d)?$/.test(text)) return null;
  const points = Number(text);
  return points > 0 ? points : null;
}

/**
 * A boat is entered after a race has been scored: what she scores in the
 * races she missed, and the heat she sails in. DNC is what the rules give
 * (RRS A5.1); the other two are redress from the protest committee.
 */
export default function LateEntryDialog({
  boat,
  sailor,
  question,
  onAnswer,
  onCancel,
}: LateEntryDialogProps) {
  const { heats, missedRaces, round } = question;
  const [heatId, setHeatId] = useState(question.suggested);
  const [missed, setMissed] = useState<Missed>('DNC');
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState(false);
  const pointsRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  const heat = heats.find((open) => open.heat_id === heatId) ?? null;
  const noPlace = heat?.noPlacePoints ?? question.noPlacePoints;
  const lastRace =
    missedRaces === 1 ? 'Q1' : t('Q1 to Q{last}', { last: missedRaces });

  const answer = (event: React.FormEvent) => {
    event.preventDefault();
    if (missedRaces === 0 || missed !== 'RDG3') {
      onAnswer({
        heatId,
        missed: {
          kind: missedRaces === 0 || missed !== 'RDG1' ? 'DNC' : missed,
        },
      });
      return;
    }
    const points = typedPoints(typed);
    if (points === null) {
      setProblem(true);
      pointsRef.current?.focus();
      return;
    }
    onAnswer({ heatId, missed: { kind: 'RDG3', points } });
  };

  const option = (kind: Missed, label: string, hint: string) => (
    <label className="late-entry-option" htmlFor={`late-${kind}`}>
      <input
        type="radio"
        id={`late-${kind}`}
        name="late-missed"
        checked={missed === kind}
        onChange={() => setMissed(kind)}
      />
      <span>
        <strong>{label}</strong>
        <span className="late-entry-hint">{hint}</span>
      </span>
    </label>
  );

  let sails: React.ReactNode;
  if (heats.length > 1) {
    sails = (
      <div className="late-entry-heat">
        <label htmlFor="late-heat">{t('Which heat does she sail in?')}</label>
        <select
          id="late-heat"
          value={heatId ?? ''}
          onChange={(event) => setHeatId(Number(event.target.value))}
        >
          {heats.map((open) => (
            <option key={open.heat_id} value={open.heat_id}>
              {open.heat_id === question.suggested
                ? t('{heat} ({n} {n|boat|boats}, suggested)', {
                    heat: open.heat_name,
                    n: open.boats,
                  })
                : t('{heat} ({n} {n|boat|boats})', {
                    heat: open.heat_name,
                    n: open.boats,
                  })}
            </option>
          ))}
        </select>
      </div>
    );
  } else if (heat) {
    sails = (
      <p>
        <T
          text={
            round === null
              ? 'She sails in **{heat}**, from race {race} on.'
              : 'She sails in **{heat}**.'
          }
          values={{ heat: heat.heat_name, race: heat.nextRace }}
        />
      </p>
    );
  } else if (question.noRoom) {
    sails = (
      <p>
        <T text="Every heat has 20 boats, the most the rules allow (SHRS 2.3). She has **no heat** until the Final Series, and is DNC in every race before it." />
      </p>
    );
  } else {
    sails = (
      <p>
        <T
          text="No heat of round {round} is left for her. She sails **from round {next}**: the app puts her in its smallest heat when you create it. If you start the Final Series instead, she sails in that."
          values={{ round: round ?? 0, next: (round ?? 0) + 1 }}
        />
      </p>
    );
  }

  return (
    <Dialog
      title={t('{boat} is entered after the start of racing', { boat })}
      className="dialog--form late-entry-dialog"
      onClose={onCancel}
      // Answers are not lost to a click beside the dialog.
      onBackdrop={() => {}}
      initialFocusRef={addRef}
    >
      <form className="dialog-form" onSubmit={answer} noValidate>
        <div className="dialog-body">
          {missedRaces > 0 && (
            <fieldset className="late-entry-missed">
              <legend>
                {t(
                  '{who} missed {n} {n|race|races} ({races}). What does {boat} score in {n|it|them}?',
                  {
                    who: sailor || boat,
                    n: missedRaces,
                    races: lastRace,
                    boat,
                  },
                )}
              </legend>
              {option(
                'DNC',
                missedRaces > 1
                  ? t('DNC: {points} points in each', { points: noPlace })
                  : t('DNC: {points} points', { points: noPlace }),
                t(
                  'The rule for a boat that was not there. Not sure? Choose this.',
                ),
              )}
              {option(
                'RDG1',
                t('Average points (RDG)'),
                t(
                  'Of the races she sails. Only if the protest committee decided so.',
                ),
              )}
              {option(
                'RDG3',
                t('Other points (RDG)'),
                t('Only if the protest committee decided so. You type them.'),
              )}
              {missed === 'RDG3' && (
                <div className="late-entry-points">
                  <label htmlFor="late-points">
                    {missedRaces > 1 ? t('Points in each race') : t('Points')}
                  </label>
                  <input
                    ref={pointsRef}
                    id="late-points"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={typed}
                    aria-invalid={problem || undefined}
                    aria-describedby={problem ? 'late-points-error' : undefined}
                    onChange={(event) => {
                      setTyped(event.target.value);
                      setProblem(false);
                    }}
                  />
                  {problem && (
                    <span
                      className="sailor-edit-error"
                      id="late-points-error"
                      role="alert"
                    >
                      {t(
                        'Type points from 0.1 to 99, with at most one decimal.',
                      )}
                    </span>
                  )}
                </div>
              )}
            </fieldset>
          )}
          {sails}
          {noPlace > question.noPlacePoints && (
            <div className="notice notice--warn notice--compact" role="status">
              <i className="fa fa-triangle-exclamation" aria-hidden="true" />
              <p>
                <T
                  text="With her the largest heat has {boats} boats, so DNF, DNS, DNC and the like score **{points}** points instead of {before} for every boat, in the races already sailed too (SHRS 5.2)."
                  values={{
                    boats: noPlace - 1,
                    points: noPlace,
                    before: question.noPlacePoints,
                  }}
                />
              </p>
            </div>
          )}
          {missedRaces > 0 && (
            <p className="muted-note">
              {t(
                'Did she sail the last race, and was only not on the list? Press Cancel, undo that race on the Scoring page, add her to its heat and score it again. Its finish order can be brought back.',
              )}
            </p>
          )}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button type="submit" ref={addRef} className="btn-success">
            <i className="fa fa-plus" aria-hidden="true" />{' '}
            {t('Add {boat}', { boat })}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
