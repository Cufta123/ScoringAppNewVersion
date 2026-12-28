import type { ReactNode } from 'react';
import plural from '../../../shared/plural';
import useEventStatus from '../../hooks/useEventStatus';

interface HeatsSummaryProps {
  eventId: number;
  /** The way on from here ("Go to Scoring"), at the end of the line. */
  action?: ReactNode;
}

/**
 * Where the racing stands, in one line, for the entries page: worded from
 * the event status (regatta-core's eventStatus: the series, the round and
 * its heats). The heats themselves (creating them, moving boats, the Final
 * Series, backups) live on the Scoring page only.
 */
export default function HeatsSummary({
  eventId,
  action = null,
}: HeatsSummaryProps) {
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
    text =
      'No heats yet. When every boat is entered, create the heats on the Scoring page.';
  } else {
    const { heats } = status;
    if (status.series === 'final') {
      const races = Math.max(0, ...heats.map((heat) => heat.races));
      text = `Final Series · ${plural(heats.length, 'fleet')} · ${plural(races, 'race')} sailed`;
    } else {
      const scored = heats.filter((heat) => heat.races > 0).length;
      text = `Qualifying round ${status.round} · ${plural(heats.length, 'heat')} · ${scored} of ${heats.length} scored`;
    }
  }

  return (
    <section className="heats-summary" aria-label="Heats">
      <p>
        <strong>Heats</strong>
        <span>{text}</span>
      </p>
      {action}
    </section>
  );
}
