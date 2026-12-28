import type { SailNumber } from '../../utils/finishOrder';
import { t } from '../../../shared/i18n';
import T from '../shared/T';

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
  return (
    <div className="notice notice--compact finish-entry-problem" role="status">
      <i className="fa fa-circle-info" aria-hidden="true" />
      <div>
        <T
          text="**Withdrawn: {boats}.** {n|She was scored WTH in her last race.|They were scored WTH in their last race.}"
          values={{ boats: boats.join(', '), n: boats.length }}
        />
        <div className="notice-actions">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onScore}
          >
            {t('Score {n|her|them} WTH again', { n: boats.length })}
          </button>
        </div>
      </div>
    </div>
  );
}
