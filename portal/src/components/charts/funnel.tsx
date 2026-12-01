import { SERIES, fmt } from "./palette";

export type FunnelStep = { label: string; value: number };

/**
 * How many reached each step, top to bottom. Bars share one baseline so the drop between
 * steps reads at a glance. Each step shows its count and its share of the first step.
 */
export function Funnel({ steps, compact }: { steps: FunnelStep[]; compact?: boolean }) {
  const first = steps[0]?.value ?? 0;
  const top = Math.max(1, ...steps.map((s) => s.value));
  const reserve = compact ? "2.5rem" : "8.5rem";
  return (
    <ol className={compact ? "grid gap-1.5" : "grid gap-2.5"}>
      {steps.map((s, i) => {
        const share = first ? Math.round((s.value / first) * 100) : 0;
        return (
          <li
            key={s.label}
            className={compact ? "grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-center gap-2" : "grid gap-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-center sm:gap-4"}
            title={`${s.label}: ${fmt(s.value)}${first ? ` (${share}% of ${steps[0].label.toLowerCase()})` : ""}`}
          >
            <p className={compact ? "truncate text-sm text-muted" : "truncate text-base font-medium text-ink"}>
              {!compact && <span className="mr-2 inline-block w-4 text-sm tabular-nums text-muted">{i + 1}</span>}
              {s.label}
            </p>
            <div className="flex items-center gap-2 border-l border-line">
              <span
                className={compact ? "block h-2.5 shrink-0 rounded-r-[3px]" : "block h-5 shrink-0 rounded-r-[4px]"}
                style={{ width: `calc((100% - ${reserve}) * ${(s.value / top).toFixed(4)})`, background: SERIES[0] }}
                aria-hidden
              />
              <span className="shrink-0 text-sm tabular-nums text-ink">
                {fmt(s.value)}
                {!compact && i > 0 && first > 0 && <span className="text-muted"> ({share}% of applied)</span>}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
