import { t } from '../../../shared/i18n';
import T from '../shared/T';

interface TakenBackNoticeProps {
  /** Boats in it. */
  boats: number;
  onTake: () => void;
  onRefuse: () => void;
}

/** This race was scored and taken back: its order can be corrected. */
export default function TakenBackNotice({
  boats,
  onTake,
  onRefuse,
}: TakenBackNoticeProps) {
  return (
    <div className="notice notice--compact finish-entry-problem" role="status">
      <i className="fa fa-rotate-left" aria-hidden="true" />
      <div>
        <T
          text="**You took this race back.** To correct a mistake, bring its finish order back ({n} {n|boat|boats}), change what was wrong and submit. If it was sailed again, start empty."
          values={{ n: boats }}
        />
        <div className="notice-actions">
          <button type="button" className="btn-outline btn-sm" onClick={onTake}>
            {t('Bring the order back')}
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onRefuse}
          >
            {t('Start empty')}
          </button>
        </div>
      </div>
    </div>
  );
}
