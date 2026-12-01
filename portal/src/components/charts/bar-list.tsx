import { SERIES, fmt } from "./palette";

export type BarRow = {
  label: string;
  /** Second line under the label, for example a code or a status. */
  sublabel?: string;
  /** One value per series. */
  values: number[];
  /** Text after the value of the first bar, for example "40%". */
  note?: string;
};

/**
 * Horizontal bars that share one baseline, one row per item. With two series each row
 * shows two thin bars. Every bar carries its value at the tip, so nothing depends on hover.
 */
export function BarList({
  rows,
  series = ["Value"],
  unit,
  max,
  dense,
}: {
  rows: BarRow[];
  /** Series names, in the fixed colour order. */
  series?: string[];
  /** Word after each value, for example "days". */
  unit?: string;
  max?: number;
  /** Narrower label column, for small charts shown side by side. */
  dense?: boolean;
}) {
  const top = Math.max(1, max ?? 0, ...rows.flatMap((r) => r.values));
  const text = (v: number, r: BarRow, si: number) => `${fmt(v)}${unit ? ` ${unit}` : ""}${si === 0 && r.note ? `  ${r.note}` : ""}`;
  const longest = Math.max(2, ...rows.flatMap((r) => r.values.map((v, si) => text(v, r, si).length)));
  // Room kept free at the end of the longest bar for its value label.
  const reserve = `${(longest * 0.5 + 0.75).toFixed(2)}rem`;
  return (
    <ul className="grid gap-3">
      {rows.map((r, ri) => (
        <li key={`${r.label}-${ri}`} className={dense ? "grid gap-1 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:items-center sm:gap-3" : "grid gap-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center sm:gap-4"}>
          <div className="min-w-0">
            <p className="truncate text-base font-medium text-ink" title={r.label}>
              {r.label}
            </p>
            {r.sublabel && (
              <p className="truncate text-sm text-muted" title={r.sublabel}>
                {r.sublabel}
              </p>
            )}
          </div>
          <div className="grid gap-0.5 border-l border-line">
            {r.values.map((v, si) => (
              <div key={si} className="flex items-center gap-2" title={`${r.label}, ${series[si] ?? "Value"}: ${fmt(v)}${unit ? ` ${unit}` : ""}`}>
                <span
                  className="block h-3.5 shrink-0 rounded-r-[4px]"
                  style={{ width: `calc((100% - ${reserve}) * ${(Math.max(0, v) / top).toFixed(4)})`, background: SERIES[si % SERIES.length] }}
                  aria-hidden
                />
                <span className="shrink-0 whitespace-pre text-sm tabular-nums text-ink">
                  {fmt(v)}
                  {unit ? <span className="text-muted"> {unit}</span> : null}
                  {si === 0 && r.note ? <span className="text-muted">{`  ${r.note}`}</span> : null}
                </span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
