import React from 'react';
import { MAX_HEAT_COUNT } from '../../utils/heatView';

interface HeatSetupBarProps {
  heatsCreated: boolean;
  numHeats: number;
  onNumHeatsChange: (count: number) => void;
  onCreateOrRecreate: () => void;
  busy: boolean;
}

/**
 * Number-of-heats choice and Create / Recreate Heats, shown in the round bar
 * while heats can be set up. Before there are heats, Create Heats is the
 * screen's next step and green; once there are, Recreate Heats (it throws
 * the draw away) is a secondary button at the far end of the bar.
 */
export default function HeatSetupBar({
  heatsCreated,
  numHeats,
  onNumHeatsChange,
  onCreateOrRecreate,
  busy,
}: HeatSetupBarProps) {
  return (
    <div className="heat-toolbar">
      <label htmlFor="numHeats" className="heat-count-label">
        Number of heats
        <select
          id="numHeats"
          value={numHeats}
          onChange={(e) => onNumHeatsChange(Number(e.target.value))}
        >
          {/* Match the backend's 1–26 heat limit (createInitialHeatsAtomic)
                  so an event of up to 26×20=520 boats can be split without
                  hitting a UI dead-end (RULE-M24). */}
          {Array.from({ length: MAX_HEAT_COUNT }, (_, i) => (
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
        {heatsCreated ? 'Recreate Heats' : 'Create Heats'}
      </button>
    </div>
  );
}
