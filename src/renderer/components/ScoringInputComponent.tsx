import useScoringInput from '../hooks/useScoringInput';
import type { ScoringHeat } from '../hooks/useScoringInput';
import type { ScoredBoat } from '../utils/finishOrder';
import BoatPickerPanel from './scoring/BoatPickerPanel';
import FinishOrderPanel from './scoring/FinishOrderPanel';

export type { ScoredBoat, ScoringHeat };
export type { ScoringBoat } from '../hooks/useScoringInput';

interface ScoringInputComponentProps {
  /** The event the heat is in (its boats are read under the event's key). */
  eventId: number;
  heat: ScoringHeat;
  onSubmit: (boatPlaces: ScoredBoat[]) => void | Promise<void>;
  /** Notifies the parent when a not-yet-submitted finish order exists, so it
   * can guard navigation away from the scoring view. */
  onDirtyChange?: (dirty: boolean) => void;
}

const ignoreDirtyChange = () => {};

function HeatScoring({
  eventId,
  heat,
  onSubmit,
  onDirtyChange,
}: Required<ScoringInputComponentProps>) {
  const scoring = useScoringInput({ eventId, heat, onSubmit, onDirtyChange });

  return (
    <div className="scoring-layout">
      <BoatPickerPanel
        boats={heat.boats}
        entryKeyOf={scoring.entryKeyOf}
        boatNumbers={scoring.boatNumbers}
        penalties={scoring.penalties}
        getPlaceDisplay={scoring.getPlaceDisplay}
        isInvalidSail={scoring.isInvalidSail}
        isMissingSail={scoring.isMissingSail}
        missingToken={scoring.missingToken}
        fetchError={scoring.fetchError}
        onRetry={scoring.retryFetch}
        onBoatClick={scoring.addBoat}
        onPenaltyChange={scoring.changePenalty}
        boatsToGo={scoring.totalBoats - scoring.scoredCount}
        onPenaltyForRest={scoring.penaltyForRest}
      />
      <FinishOrderPanel scoring={scoring} />
    </div>
  );
}

/** Made anew for another heat, so it starts from an empty finish order. */
function ScoringInputComponent({
  eventId,
  heat,
  onSubmit,
  onDirtyChange = ignoreDirtyChange,
}: ScoringInputComponentProps) {
  return (
    <HeatScoring
      key={heat.heat_id}
      eventId={eventId}
      heat={heat}
      onSubmit={onSubmit}
      onDirtyChange={onDirtyChange}
    />
  );
}

export default ScoringInputComponent;
