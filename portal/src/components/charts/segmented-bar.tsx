import { fmt } from "./palette";

export type Segment = { name: string; value: number; color: string; /** Dark text on light fills, white on dark ones. */ darkText?: boolean };

/**
 * Wholes split into parts, one bar per row on a shared scale, so both the split and the
 * size of each whole compare across rows. A part prints its number only when it has room.
 */
export function SegmentedBars({ rows, unit }: { rows: { label: string; sublabel?: string; segments: Segment[] }[]; unit?: string }) {
  const totals = rows.map((r) => r.segments.reduce((s, x) => s + Math.max(0, x.value), 0));
  const top = Math.max(1, ...totals);
  return (
    <ul className="grid gap-4">
      {rows.map((r, ri) => (
        <li key={r.label} className="grid gap-1.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
          <div className="min-w-0">
            <p className="truncate text-base font-medium text-ink">{r.label}</p>
            {r.sublabel && <p className="truncate text-sm text-muted">{r.sublabel}</p>}
          </div>
          {totals[ri] === 0 ? (
            <p className="text-sm text-muted">Nothing to show yet</p>
          ) : (
            <div className="flex h-7 gap-0.5" style={{ width: `${((totals[ri] / top) * 100).toFixed(2)}%`, minWidth: "1rem" }} role="img" aria-label={`${r.label}: ${r.segments.map((s) => `${s.name} ${fmt(s.value)}`).join(", ")}`}>
              {r.segments
                .filter((s) => s.value > 0)
                .map((s) => (
                  <span
                    key={s.name}
                    className="flex min-w-0 items-center rounded-[4px] px-2 text-sm font-medium tabular-nums"
                    style={{ flexGrow: s.value, flexBasis: 0, background: s.color, color: s.darkText ? "#111827" : "#ffffff" }}
                    title={`${s.name}: ${fmt(s.value)}${unit ? ` ${unit}` : ""}`}
                  >
                    {s.value / top >= 0.08 ? fmt(s.value) : null}
                  </span>
                ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
