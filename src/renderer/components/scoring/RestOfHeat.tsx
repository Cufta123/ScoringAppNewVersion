import { penaltyLabel } from '../../constants/penaltyLabels';

/** What many boats of a heat can have in common; the rest is one boat's. */
const REST_CODES = ['DNF', 'DNS', 'DNC'];

interface RestOfHeatProps {
  /** How many boats have neither a place nor a penalty yet. */
  boats: number;
  onCode: (code: string) => void;
}

/**
 * One code for every boat not scored yet: ten boats that the time limit
 * stopped, or that did not come today, are one choice instead of ten. Always
 * under the table, so the rows never move under the pointer.
 */
export default function RestOfHeat({ boats, onCode }: RestOfHeatProps) {
  return (
    <label className="rest-of-heat" htmlFor="rest-of-heat">
      {boats > 0
        ? `The ${boats === 1 ? '1 boat' : `${boats} boats`} not scored yet:`
        : 'Every boat is scored.'}
      {/* Always shows "Same penalty…": choosing a code asks first. */}
      <select
        id="rest-of-heat"
        value=""
        disabled={boats === 0}
        onChange={(e) => onCode(e.target.value)}
      >
        <option value="">Same penalty for all…</option>
        {REST_CODES.map((code) => (
          <option key={code} value={code}>
            {penaltyLabel(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
