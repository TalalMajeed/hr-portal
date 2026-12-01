/**
 * Chart colours. Two series at most: teal first, sand second, always in that order.
 * Checked with the dataviz palette validator on a white surface: the pair passes the lightness
 * band, chroma floor and colour-blind separation. Brand teal (#008080) sits a hair under the
 * chroma floor, so marks use a slightly brighter step of the same hue. Sand is below 3:1 on
 * white, so every sand mark carries a visible value label and the table below repeats it.
 */
export const SERIES = ["#008f8f", "#d4a24c"] as const;

/** The unfilled part of a meter or the "rest" of a whole. Not a series. */
export const TRACK = "#e3e6eb";
/** Lighter step of the teal ramp, for a meter track under a teal fill. */
export const TEAL_TRACK = "#c9e2e2";

export function fmt(n: number) {
  return Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}
