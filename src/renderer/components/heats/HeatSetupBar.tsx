import { t } from '../../../shared/i18n';

interface HeatSetupBarProps {
  heatsCreated: boolean;
  numHeats: number;
  /** The most that can be chosen: 26, or one for each boat entered. */
  mostHeats: number;
  onNumHeatsChange: (count: number) => void;
  onCreateOrRecreate: () => void;
  busy: boolean;
}

/**
 * Number-of-heats choice and Create / Recreate heats, shown in the round bar
 * while heats can be set up. Before there are heats, Create heats is the
 * screen's next step and green; once there are, Recreate heats (it throws
 * the draw away) is a secondary button at the far end of the bar.
 */
export default function HeatSetupBar({
  heatsCreated,
  numHeats,
  mostHeats,
  onNumHeatsChange,
  onCreateOrRecreate,
  busy,
}: HeatSetupBarProps) {
  return (
    <div className="heat-toolbar">
      <label htmlFor="numHeats" className="heat-count-label">
        {t('Number of heats')}
        <select
          id="numHeats"
          value={numHeats}
          onChange={(e) => onNumHeatsChange(Number(e.target.value))}
        >
          {/* Match the backend's 1–26 heat limit (createInitialHeatsAtomic)
                  so an event of up to 26×20=520 boats can be split without
                  hitting a UI dead-end. */}
          {Array.from({ length: mostHeats }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={heatsCreated ? 'btn-outline' : 'btn-success'}
        onClick={onCreateOrRecreate}
        disabled={busy}
      >
        <i
          className={`fa ${heatsCreated ? 'fa-rotate' : 'fa-layer-group'}`}
          aria-hidden="true"
        />
        {heatsCreated ? t('Recreate heats') : t('Create heats')}
      </button>
    </div>
  );
}
