import { eq } from "drizzle-orm";
import { db, pool } from "@/lib/db";
import { positions } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { canManagePosition, visiblePositionIds } from "@/lib/access";
import { REPORTS, type ReportTable } from "@/lib/reports";
import { applicantDataSheet, readApplicationFilters } from "@/lib/applicant-data";
import { getBoardPack } from "@/lib/board";
import { fileResponse, toCsv, toXlsx } from "@/lib/export";
import { audit } from "@/lib/audit";
import { ROUND_LABELS, STAFF_ROLES } from "@/lib/constants";
import { round1 } from "@/lib/format";
import type { PanelRound } from "@/lib/db/schema";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** I9: every report and the board pack as Excel or CSV, and the applicant data as Excel. `all` exports every table (data ownership). */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[report]">) {
  const user = await getUser();
  if (!user || !STAFF_ROLES.includes(user.role)) return new Response("Not allowed", { status: 403 });
  const { report } = await ctx.params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const stamp = new Date().toISOString().slice(0, 10);
  let tables: ReportTable[];
  let name = report;

  if (report === "applicant-data") {
    if (format === "csv") return new Response("Applicant Data downloads as Excel only.", { status: 400 });
    // Ticked rows, if any; otherwise everything the filters match.
    const ids = url.searchParams.getAll("ids");
    const picked = ids.length ? ids.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31) : null;
    const sheet = await applicantDataSheet(await visiblePositionIds(user), readApplicationFilters(Object.fromEntries(url.searchParams)), picked);
    await audit(user.id, "exported", "report", null, `${report}.xlsx: ${sheet.description}`);
    return fileResponse(await toXlsx([sheet]), `du-applicant-data-${stamp}.xlsx`, XLSX);
  }

  if (report === "board") {
    const p = (await db.select().from(positions).where(eq(positions.id, Number(url.searchParams.get("position")))))[0];
    if (!p || !canManagePosition(user, p)) return new Response("Not found", { status: 404 });
    name = `${p.code}-${report}`;
    const pack = (await getBoardPack(p.id))!;
    const rounds = (["interview", "talk", "second_round"] as PanelRound[]).filter((r) => pack.candidates.some((c) => c.rounds[r]));
    tables = [
      {
        key: "board",
        title: `Selection Board: ${p.title}`,
        description: `${p.code}. Weighted scores out of 100 from the position's rubric.`,
        columns: ["Panel rank", "Application no.", "Candidate", "Shortlisting", ...rounds.map((r) => ROUND_LABELS[r]), "Overall", "Board decision", "Board rank", "Offer"],
        rows: pack.candidates.map((c) => [
          c.consensusRank ?? "",
          c.appNo,
          c.name,
          round1(c.shortlistScore),
          ...rounds.map((r) => round1(c.rounds[r]?.avg)),
          round1(c.overall),
          c.decision?.decision.replace("_", " ") ?? "",
          c.decision?.rank ?? "",
          c.offer?.status ?? "",
        ]),
      },
    ];
  } else if (report === "all") {
    if (!["super_admin", "ed"].includes(user.role)) return new Response("Only the super admin or ED can export all data.", { status: 403 });
    const SKIP = new Set(["auth_sessions", "document_files", "__drizzle_migrations"]);
    const HIDDEN = new Set(["password_hash", "access_token", "verify_token", "reset_token"]);
    const names = (await pool.query<{ table_name: string }>("select table_name from information_schema.tables where table_schema = 'public' order by table_name")).rows
      .map((r) => r.table_name)
      .filter((t) => !SKIP.has(t));
    tables = [];
    for (const t of names) {
      const { rows, fields } = await pool.query(`select * from "${t.replace(/"/g, "")}" order by 1`);
      const columns = fields.map((f) => f.name).filter((c) => !HIDDEN.has(c));
      tables.push({
        key: t,
        title: t,
        description: `${rows.length} rows`,
        columns,
        rows: rows.map((r: Record<string, unknown>) => columns.map((c) => (r[c] === null ? "" : typeof r[c] === "object" ? JSON.stringify(r[c]) : (r[c] as string | number)))),
      });
    }
    if (format === "csv") return new Response("Use Excel for the full export: it has one sheet per table.", { status: 400 });
    name = "du-portal-all-data";
  } else if (REPORTS[report]) {
    tables = [await REPORTS[report](await visiblePositionIds(user))];
  } else {
    return new Response("Unknown report", { status: 404 });
  }

  await audit(user.id, "exported", "report", null, `${name}.${format}`);
  if (format === "csv") return fileResponse(toCsv(tables[0]), `${name}-${stamp}.csv`, "text/csv; charset=utf-8");
  return fileResponse(await toXlsx(tables), `${name}-${stamp}.xlsx`, XLSX);
}
