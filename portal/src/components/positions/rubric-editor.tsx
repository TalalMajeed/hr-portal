"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { RoundKind, RubricContent, RubricItem } from "@/lib/db/schema";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

const ROUNDS: { key: RoundKind; label: string }[] = [
  { key: "shortlisting", label: "Shortlisting" },
  { key: "interview", label: "Interview" },
  { key: "talk", label: "Faculty talk" },
  { key: "second_round", label: "Second round" },
];

/** A7: one rubric per round, weights adding up to 100. Sent to the server as JSON. */
export function RubricEditor({ initial }: { initial: RubricContent }) {
  const [rubric, setRubric] = useState<RubricContent>(initial);
  const [round, setRound] = useState<RoundKind>("shortlisting");
  const items = rubric[round];
  const total = items.reduce((s, i) => s + (Number(i.weight) || 0), 0);
  const setItems = (fn: (xs: RubricItem[]) => RubricItem[]) => setRubric((r) => ({ ...r, [round]: fn(r[round]) }));
  const update = (i: number, patch: Partial<RubricItem>) => setItems((xs) => xs.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  return (
    <div className="grid gap-4">
      <input type="hidden" name="rubric" value={JSON.stringify(rubric)} />
      <div role="tablist" aria-label="Round" className="flex flex-wrap gap-2">
        {ROUNDS.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={round === r.key}
            onClick={() => setRound(r.key)}
            className={cn(
              "min-h-9 rounded-lg border px-3 text-base font-medium transition-colors duration-150",
              round === r.key ? "border-teal bg-tint text-teal-dark" : "border-line bg-white text-ink hover:border-teal",
            )}
          >
            {r.label} <span className="font-normal text-muted">({rubric[r.key].length})</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        <div className="hidden grid-cols-[minmax(0,1fr)_96px_96px_96px_36px] gap-3 text-sm font-medium text-muted sm:grid" aria-hidden>
          <span>Criterion</span>
          <span>Weight %</span>
          <span>Max score</span>
          <span>Min score</span>
          <span />
        </div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-3 gap-3 border-t border-hairline pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[minmax(0,1fr)_96px_96px_96px_36px] sm:border-t-0 sm:pt-0">
            <label className="col-span-3 grid gap-1 sm:col-span-1">
              <span className="text-sm text-muted sm:sr-only">Criterion</span>
              <Input value={it.label} onChange={(e) => update(i, { label: e.target.value })} placeholder="For example: Subject knowledge" />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted sm:sr-only">Weight %</span>
              <Input placeholder="25" type="number" inputMode="numeric" min={0} max={100} value={it.weight} onChange={(e) => update(i, { weight: Number(e.target.value) })} />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted sm:sr-only">Max score</span>
              <Input placeholder="10" type="number" inputMode="numeric" min={1} value={it.maxScore} onChange={(e) => update(i, { maxScore: Number(e.target.value) })} />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted sm:sr-only">Min score</span>
              <Input placeholder="0" type="number" inputMode="numeric" min={0} value={it.minScore} onChange={(e) => update(i, { minScore: Number(e.target.value) })} />
            </label>
            <div className="col-span-3 flex justify-end sm:col-span-1">
              <button
                type="button"
                aria-label={`Remove ${it.label || "criterion"}`}
                onClick={() => setItems((xs) => xs.filter((_, n) => n !== i))}
                className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-base text-muted">No criteria for this round yet.</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={() => setItems((xs) => [...xs, { key: "", label: "", weight: 0, maxScore: 10, minScore: 0 }])}>
          <Plus aria-hidden /> Add a criterion
        </Button>
        <p className={cn("text-base font-semibold tabular-nums", items.length && total !== 100 ? "text-danger" : "text-success")}>
          Weights total {total} of 100
        </p>
      </div>
    </div>
  );
}
