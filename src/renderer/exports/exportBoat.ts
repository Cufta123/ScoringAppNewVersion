import { toSubgroupLabel } from '../../shared/subgroups';

/** A boat with her sailor, as the entry and heat queries return her. */
export interface ExportBoat {
  name?: string | null;
  surname?: string | null;
  country?: string | null;
  sail_number?: number | string | null;
  model?: string | null;
  boat_type?: string | null;
  subgroup?: string | null;
  category?: string | null;
  category_name?: string | null;
}

/** A value as trimmed text ('' for none). */
export const textOf = (value: unknown): string => String(value ?? '').trim();

/** Her subgroup and her model, as every document prints them ('' for none). */
export const boatDetails = (boat: ExportBoat) => ({
  subgroup:
    toSubgroupLabel(boat.subgroup || boat.category || boat.category_name) ?? '',
  model: textOf(boat.model ?? boat.boat_type),
});
