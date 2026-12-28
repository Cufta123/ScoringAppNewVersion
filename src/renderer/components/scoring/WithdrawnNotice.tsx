import type { SailNumber } from '../../utils/finishOrder';

interface WithdrawnNoticeProps {
  /** Withdrawn in an earlier race, and not scored in this one yet. */
  boats: SailNumber[];
  onScore: () => void;
}

/**
 * A boat that went home is still in her heats (SHRS has no other way): her
 * WTH is offered in every race after, not picked from the list each time.
 */
export default function WithdrawnNotice({
  boats,
  onScore,
}: WithdrawnNoticeProps) {
  const one = boats.length === 1;
  return (
    <div className="notice notice--compact finish-entry-problem" role="status">
      <i className="fa fa-circle-info" aria-hidden="true" />
      <div>
        <strong>Withdrawn: {boats.join(', ')}.</strong>{' '}
        {one
          ? 'She was scored WTH in her last race.'
          : 'They were scored WTH in their last race.'}
        <div className="notice-actions">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onScore}
          >
            Score {one ? 'her' : 'them'} WTH again
          </button>
        </div>
      </div>
    </div>
  );
}
