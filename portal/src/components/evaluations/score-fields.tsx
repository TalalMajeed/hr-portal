import type { RubricItem, Scores } from "@/lib/db/schema";
import { SCORE_MAX } from "@/lib/scoring";

/**
 * One large number field per rubric item. Comfortable to fill in on a phone: full-width rows,
 * a numeric keypad and the range shown next to each label.
 */
export function ScoreFields({ items, scores, disabled }: { items: RubricItem[]; scores: Scores; disabled?: boolean }) {
  if (!items.length) return <p className="text-muted">No rubric has been set for this round yet. Ask HR to add one.</p>;
  return (
    <fieldset className="grid gap-3" disabled={disabled}>
      <legend className="sr-only">Scores</legend>
      {items.map((it) => (
        <div key={it.key} className="flex items-center justify-between gap-4 rounded-lg border border-line bg-white px-3 py-3">
          <label htmlFor={`score_${it.key}`} className="min-w-0">
            <span className="block text-base font-medium text-ink">{it.label}</span>
            <span className="block text-sm text-muted">
              0 to {SCORE_MAX} · weight {it.weight}%
            </span>
          </label>
          <input
            id={`score_${it.key}`}
            name={`score_${it.key}`}
            type="number"
            placeholder={`0 to ${SCORE_MAX}`}
            inputMode="decimal"
            min={0}
            max={SCORE_MAX}
            step={0.5}
            defaultValue={scores[it.key] ?? ""}
            className="h-12 w-20 shrink-0 rounded-lg border border-line bg-white px-2 text-center text-lg tabular-nums text-ink focus:border-teal focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal disabled:bg-off"
          />
        </div>
      ))}
    </fieldset>
  );
}
