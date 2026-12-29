import "server-only";
import ExcelJS from "exceljs";
import type { Cell, ReportTable } from "@/lib/reports";

/** A cell with a bold heading over its text, such as a question and its answer. */
type TitledText = { heading: string; text: string };

/** What a sheet needs. `longText` lists columns that hold paragraphs; `freezeColumns` keeps that many in view when scrolling right. A Date is written as a real Excel date and time in PKT, so it sorts and filters. */
export type SheetTable = { title: string; description: string; columns: string[]; rows: (Cell | Date | TitledText)[][]; autoFilter?: boolean; longText?: number[]; freezeColumns?: number };

const DATE_FORMAT = "d mmm yyyy hh:mm";
const PKT_OFFSET = 5 * 3_600_000;

/** One sheet per table, DU teal header row, frozen header, sensible column widths. */
export async function toXlsx(tables: SheetTable[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "DU Job Portal";
  wb.created = new Date();
  for (const t of tables) {
    const ws = wb.addWorksheet(t.title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet");
    ws.addRow([t.title]).font = { bold: true, size: 14 };
    ws.addRow([t.description]).font = { color: { argb: "FF4B5563" } };
    ws.addRow([]);
    const header = ws.addRow(t.columns);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008080" } };
    });
    for (const r of t.rows) {
      // Excel dates carry no time zone, so the PKT clock time is what gets written.
      const row = ws.addRow(
        r.map((v) => {
          if (v instanceof Date) return new Date(v.getTime() + PKT_OFFSET);
          if (typeof v === "object") return { richText: [{ font: { bold: true }, text: v.heading }, { text: `\n\n${v.text}` }] };
          return v;
        }),
      );
      r.forEach((v, i) => {
        if (v instanceof Date) row.getCell(i + 1).numFmt = DATE_FORMAT;
      });
    }
    if (t.autoFilter && t.rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + t.rows.length, column: t.columns.length } };
    if (t.longText?.length) {
      // Paragraphs wrap inside a fixed row height, so one long answer doesn't push every other row off the screen.
      for (let i = 0; i < t.rows.length; i++) {
        const row = ws.getRow(5 + i);
        row.height = 150;
        row.alignment = { vertical: "top" };
        for (const c of t.longText) row.getCell(c + 1).alignment = { vertical: "top", wrapText: true };
      }
    }
    ws.views = [{ state: "frozen", ySplit: 4, xSplit: t.freezeColumns ?? 0 }];
    t.columns.forEach((col, i) => {
      const longest = Math.max(col.length, ...t.rows.map((r) => (r[i] instanceof Date ? DATE_FORMAT.length : String(r[i] ?? "").length)));
      ws.getColumn(i + 1).width = t.longText?.includes(i) ? 60 : Math.min(60, Math.max(10, longest + 2));
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function toCsv(t: ReportTable) {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [t.columns, ...t.rows].map((r) => r.map(esc).join(",")).join("\r\n");
}

export function fileResponse(body: Buffer | string, filename: string, type: string) {
  return new Response(typeof body === "string" ? body : new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
