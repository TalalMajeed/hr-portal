import type { ReactNode } from "react";
import { Table2 } from "lucide-react";
import type { ReportTable } from "@/lib/reports";
import { STAGES } from "@/lib/constants";
import { TableCard } from "@/components/ui/table";
import { cn } from "@/components/ui/cn";

/**
 * The full figures of a report as their own table block, under the charts.
 * The time-to-hire table numbers its ten stage columns so it fits a laptop screen; the key is in the footer.
 */
export function ReportFigures({ table, actions }: { table: ReportTable; actions?: ReactNode }) {
  const numeric = new Set(table.numeric ?? []);
  const stageFrom = table.key === "time" ? 4 : -1;
  const headers = table.columns.map((c, i) => {
    if (stageFrom >= 0 && i >= stageFrom) return { label: String(i - stageFrom + 1), title: `Days in stage ${i - stageFrom + 1}: ${STAGES[i - stageFrom]?.name ?? c}` };
    if (table.key === "time" && i === 2) return { label: "Days", title: c };
    return { label: c, title: undefined };
  });
  const dense = table.columns.length > 9;
  const pad = dense ? "px-2 first:pl-4 last:pr-4" : "px-3 first:pl-4 last:pr-4";
  return (
    <TableCard
      title={table.title}
      description={table.description}
      icon={<Table2 />}
      actions={actions}
      minWidth={dense ? 760 : table.columns.length > 5 ? 640 : undefined}
      footer={
        stageFrom >= 0 ? (
          <>
            <span className="font-medium text-ink">Stage columns, in days: </span>
            {STAGES.map((st) => `${st.n} ${st.name}`).join(", ")}.
          </>
        ) : undefined
      }
    >
      <thead className="border-b border-line bg-off/70 text-sm text-muted">
        <tr>
          {headers.map((h, i) => (
            <th key={i} scope="col" title={h.title} className={cn(pad, "py-2.5 align-bottom font-medium", numeric.has(i) ? "text-right" : "whitespace-nowrap text-left")}>
              {h.title ? <abbr title={h.title} className="no-underline">{h.label}</abbr> : h.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.length === 0 ? (
          <tr>
            <td colSpan={table.columns.length} className="px-4 py-8 text-center text-muted">
              No data yet.
            </td>
          </tr>
        ) : (
          table.rows.map((r, ri) => (
            <tr key={ri} className={cn("border-b border-hairline last:border-b-0 hover:bg-off/60", r[0] === "Total" && "bg-off/50 font-semibold")}>
              {r.map((v, ci) => (
                <td key={ci} className={cn(pad, "py-2.5 align-top", numeric.has(ci) ? "text-right tabular-nums" : ci === 0 ? "whitespace-nowrap" : "break-words", v === "" && "text-muted")}>
                  {v === "" && numeric.has(ci) ? <span aria-label="Not reached">·</span> : v}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </TableCard>
  );
}
