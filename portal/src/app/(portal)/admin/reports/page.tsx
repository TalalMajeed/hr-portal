import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { asc, inArray } from "drizzle-orm";
import { BarChart3, Building2, FileDown, FileSpreadsheet, Filter, PieChart, Printer, Send, Timer, UserRound, Users } from "lucide-react";
import { db } from "@/lib/db";
import { positions } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { REPORTS } from "@/lib/reports";
import { STAFF_ROLES } from "@/lib/constants";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ButtonAnchor, Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { ReportCharts } from "@/components/reports/report-charts";
import { ReportFigures } from "@/components/reports/report-figures";
import { cn } from "@/components/ui/cn";

export const metadata: Metadata = { title: "Reports" };

const ORDER = ["summary", "pipeline", "hr", "time", "source", "panel", "applicants"];
const SHORT: Record<string, { label: string; icon: ReactNode }> = {
  summary: { label: "Summary per post", icon: <BarChart3 aria-hidden /> },
  pipeline: { label: "Pipeline", icon: <Filter aria-hidden /> },
  hr: { label: "HR summary", icon: <PieChart aria-hidden /> },
  time: { label: "Time to hire", icon: <Timer aria-hidden /> },
  source: { label: "Sources and agencies", icon: <Send aria-hidden /> },
  panel: { label: "Panel activity", icon: <Users aria-hidden /> },
  applicants: { label: "Applicant profile", icon: <UserRound aria-hidden /> },
};

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const user = await requireUser(STAFF_ROLES);
  const sp = await searchParams;
  const key = typeof sp.r === "string" && REPORTS[sp.r] ? sp.r : "summary";
  const scope = await visiblePositionIds(user);
  const table = await REPORTS[key](scope);
  const posList = await db
    .select({ id: positions.id, code: positions.code, title: positions.title })
    .from(positions)
    .where(scope ? inArray(positions.id, scope.length ? scope : [-1]) : undefined)
    .orderBy(asc(positions.code));

  return (
    <>
      <PageHeader
        title="Reports"
        description="Charts first, full figures underneath. Every report exports to Excel, CSV and a print-ready PDF in DU format."
        actions={
          ["super_admin", "ed"].includes(user.role) && (
            <ButtonAnchor href="/api/export/all" variant="secondary">
              <FileDown aria-hidden /> Export all data
            </ButtonAnchor>
          )
        }
      />
      <nav aria-label="Reports" className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-2">
          {ORDER.map((k) => (
            <li key={k}>
              <Link
                href={`/admin/reports?r=${k}`}
                aria-current={k === key ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-base font-medium no-underline transition-colors duration-150 [&_svg]:size-4",
                  k === key ? "border-teal bg-tint text-teal-dark" : "border-line bg-white text-ink hover:border-teal [&_svg]:text-muted",
                )}
              >
                {SHORT[k].icon}
                {SHORT[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-4">
        <ReportCharts table={table} />

        <ReportFigures
          table={table}
          actions={
            <>
              <ButtonAnchor href={`/api/export/${key}`} size="sm" variant="secondary">
                <FileSpreadsheet aria-hidden /> Excel
              </ButtonAnchor>
              <ButtonAnchor href={`/api/export/${key}?format=csv`} size="sm" variant="secondary">
                <FileDown aria-hidden /> CSV
              </ButtonAnchor>
              <ButtonAnchor href={`/print/reports/${key}`} target="_blank" size="sm" variant="secondary">
                <Printer aria-hidden /> PDF
              </ButtonAnchor>
            </>
          }
        />

        <Card>
          <CardHeader title="Applications of a post" description="Download every application of one position with its status." icon={<Building2 />} />
          <CardBody>
            <form action="/api/export/applications" method="get" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end">
              <Field label="Position" htmlFor="position">
                <Select id="position" name="position" required defaultValue="">
                  <option value="" disabled>
                    Choose a position
                  </option>
                  {posList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} {p.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Format" htmlFor="format">
                <Select id="format" name="format" defaultValue="xlsx">
                  <option value="xlsx">Excel</option>
                  <option value="csv">CSV</option>
                </Select>
              </Field>
              <Button type="submit" variant="secondary">
                <FileDown aria-hidden /> Download
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
