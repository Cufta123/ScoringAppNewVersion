import useEventStatus from '../../hooks/useEventStatus';
import { t } from '../../../shared/i18n';

interface HeatsSummaryProps {
  eventId: number;
}

/**
 * Where the racing stands, in one line, for the entries page: worded from
 * the event status (regatta-core's eventStatus: the series, the round and
 * its heats). The heats themselves (creating them, moving boats, the Final
 * Series, backups) live on the Scoring page only.
 */
export default function HeatsSummary({ eventId }: HeatsSummaryProps) {
  const { status, loadFailed } = useEventStatus(
    eventId,
    'Could not load heats for this event.',
  );

  let text: string;
  if (loadFailed) {
    text = 'Could not load the heats. Open Scoring to see them.';
  } else if (!status) {
    text = '';
  } else if (status.series === 'entries') {
    text = t('Not made yet. First enter every boat.');
  } else {
    const { heats } = status;
    if (status.series === 'final') {
      const races = Math.max(0, ...heats.map((heat) => heat.races));
      text = t(
        'Final Series · {n} {n|fleet|fleets} · {races} {races|race|races} sailed',
        { n: heats.length, races },
      );
    } else {
      const scored = heats.filter((heat) => heat.races > 0).length;
      text = t(
        'Qualifying round {round} · {n} {n|heat|heats} · {scored} of {n} scored',
        { round: status.round ?? 0, n: heats.length, scored },
      );
    }
  }

  return (
    <section className="heats-summary" aria-label={t('Heats')}>
      <p>
        <strong>{t('Heats')}</strong>
        <span>{text}</span>
      </p>
    </section>
  );
}
