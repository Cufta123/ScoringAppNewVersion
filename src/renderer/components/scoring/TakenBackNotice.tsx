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
        <strong>You took this race back.</strong> To correct a mistake, bring
        its finish order back ({boats} {boats === 1 ? 'boat' : 'boats'}), change
        what was wrong and submit. If it was sailed again, start empty.
        <div className="notice-actions">
          <button type="button" className="btn-outline btn-sm" onClick={onTake}>
            Bring the order back
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onRefuse}
          >
            Start empty
          </button>
        </div>
      </div>
    </div>
  );
}
