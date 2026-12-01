import { SERIES, TEAL_TRACK, fmt } from "./palette";

export type MeterRow = { label: string; sublabel?: string; value: number; total: number; note?: string };

/** One ratio per row against its own whole: a name, a bar and a figure. The bar drops under the name on phones. */
export function MeterList({ rows, emptyText = "None due" }: { rows: MeterRow[]; emptyText?: string }) {
  return (
    <ul className="grid gap-3">
      {rows.map((r, i) => {
        const share = r.total > 0 ? Math.min(1, r.value / r.total) : 0;
        return (
          <li key={`${r.label}-${i}`} className="grid gap-1 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto] sm:items-center sm:gap-4" title={`${r.label}: ${fmt(r.value)} of ${fmt(r.total)}`}>
            <div className="min-w-0">
              <p className="truncate text-base font-medium text-ink">{r.label}</p>
              {r.sublabel && <p className="truncate text-sm text-muted">{r.sublabel}</p>}
            </div>
            <span className="block h-2 overflow-hidden rounded-full" style={{ background: TEAL_TRACK }} aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${(share * 100).toFixed(2)}%`, background: SERIES[0] }} />
            </span>
            <p className="text-sm tabular-nums text-ink sm:min-w-36 sm:text-right">
              {r.total > 0 ? (
                <>
                  {fmt(r.value)} of {fmt(r.total)}
                </>
              ) : (
                <span className="text-muted">{emptyText}</span>
              )}
              {r.note && <span className="text-muted">{`, ${r.note}`}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
