import type { RubricItem, Scores } from "@/lib/db/schema";

/** Every rubric criterion is scored from 0 to this number. */
export const SCORE_MAX = 10;

/**
 * Weighted total on a 0 to 100 scale. Each item counts as score / SCORE_MAX times its weight.
 * Returns null when no item has been scored.
 */
export function weightedTotal(scores: Scores | null | undefined, items: RubricItem[]): number | null {
  if (!scores || !items.length) return null;
  const totalWeight = items.reduce((s, i) => s + (i.weight || 0), 0) || 1;
  let sum = 0;
  let any = false;
  for (const it of items) {
    const v = scores[it.key];
    if (typeof v === "number" && Number.isFinite(v)) {
      any = true;
      sum += (Math.min(v, SCORE_MAX) / SCORE_MAX) * (it.weight || 0);
    }
  }
  return any ? (sum / totalWeight) * 100 : null;
}

/** Reads rubric scores from form fields named `score_<key>`, each 0 to SCORE_MAX. */
export function readScores(fd: FormData, items: RubricItem[]) {
  const scores: Scores = {};
  const errors: string[] = [];
  for (const it of items) {
    const raw = fd.get(`score_${it.key}`);
    if (raw === null || String(raw).trim() === "") continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > SCORE_MAX) {
      errors.push(`${it.label} must be between 0 and ${SCORE_MAX}.`);
      continue;
    }
    scores[it.key] = n;
  }
  return { scores, errors, complete: items.every((i) => typeof scores[i.key] === "number") };
}

export type RankedRow<T> = T & { total: number | null; rank: number | null };

/** Sorts rows by total (highest first) and gives tied totals the same rank. */
export function rankByTotal<T extends { total: number | null }>(rows: T[]): (T & { rank: number | null })[] {
  const sorted = [...rows].sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
  let lastTotal: number | null = null;
  let lastRank = 0;
  return sorted.map((r, i) => {
    if (r.total === null) return { ...r, rank: null };
    const rank = r.total === lastTotal ? lastRank : i + 1;
    lastTotal = r.total;
    lastRank = rank;
    return { ...r, rank };
  });
}
