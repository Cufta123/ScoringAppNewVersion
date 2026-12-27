/**
 * How big the app's text (and everything with it) is. The biggest still fits
 * a 1024-pixel screen: it is then laid out as an 800-pixel one.
 */
export const TEXT_SIZES = [
  { id: 'normal', label: 'Normal', zoom: 1 },
  { id: 'large', label: 'Large', zoom: 1.15 },
  { id: 'largest', label: 'Largest', zoom: 1.3 },
] as const;

export type TextSizeId = (typeof TEXT_SIZES)[number]['id'];

export const isTextSize = (value: unknown): value is TextSizeId =>
  TEXT_SIZES.some(({ id }) => id === value);
