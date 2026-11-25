/**
 * Heat-name conventions shared by the main process and the renderer.
 *
 * Qualifying heats are named "Heat <letters><round>" ("Heat B3" = group B,
 * round 3); each round of a progressive or pre-assigned series is a fresh set
 * of heats. Final fleets are "Final <fleet>".
 */

/**
 * The qualifying round a heat belongs to: the numeric suffix of its name
 * ("Heat B3" -> 3). This — not `Races.race_number`, which counts races WITHIN
 * one heat and is therefore 1 for nearly every qualifying race — is what tells
 * two rounds apart. Returns null for a name that is not a qualifying heat.
 */
export function getHeatRoundFromName(heat_name: string): number | null {
  const match = String(heat_name).match(/Heat\s+([A-Z]+)(\d*)/);
  if (!match) {
    return null;
  }
  return match[2] ? parseInt(match[2], 10) : 0;
}

/** The group letters of a qualifying heat ("Heat B3" -> "B"), or null. */
export function getHeatGroupFromName(heat_name: string): string | null {
  const match = String(heat_name).match(/Heat\s+([A-Z]+)/);
  return match ? match[1] : null;
}

/**
 * How many distinct qualifying heat groups ("Heat A1", "Heat B1", "Heat A2"
 * -> 2) a set of heats has. Names that are not qualifying heats are ignored.
 * Read by the renderer only (`useHeatList`): the heat count the Scoring page
 * shows for existing heats, and whether a qualifying race is named per round
 * ("Q4") because the event has several heats. The Final Series and the
 * one-fleet verdict (SHRS 1.1, 4.1) are regatta-core's (`eventStatus`).
 */
export function countQualifyingGroups(
  heats: ReadonlyArray<{ heat_name: string }>,
): number {
  const groups = new Set<string>();
  heats.forEach((heat) => {
    const group = getHeatGroupFromName(heat.heat_name);
    if (group !== null) {
      groups.add(group);
    }
  });
  return groups.size;
}

/**
 * Names of the heats of the SAME group that belong to a later round than
 * `heatName` ("Heat A1" -> ["Heat A2", "Heat A3"]). A later round was seeded
 * from this round's results (SHRS 3.1(2)). Empty for a name that is not a
 * qualifying heat.
 */
export function laterRoundHeatNames(
  allHeats: ReadonlyArray<{ heat_name: string }>,
  heatName: string,
): string[] {
  const group = getHeatGroupFromName(heatName);
  const round = getHeatRoundFromName(heatName);
  if (group === null || round === null) return [];
  return allHeats
    .filter((other) => {
      const otherRound = getHeatRoundFromName(other.heat_name);
      return (
        getHeatGroupFromName(other.heat_name) === group &&
        otherRound !== null &&
        otherRound > round
      );
    })
    .map((other) => other.heat_name);
}
