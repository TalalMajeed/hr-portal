import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BarChart3, FileDown, FileSpreadsheet, Filter, Inbox, PieChart, Printer, Send, Timer, UserRound, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { REPORTS } from "@/lib/reports";
import { STAFF_ROLES } from "@/lib/constants";
import { PageHeader } from "@/components/ui/page-header";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { ApplicationsList, EXPORT_FORM } from "@/components/reports/applications-list";
import { ReportCharts } from "@/components/reports/report-charts";
import { ReportFigures } from "@/components/reports/report-figures";
import { cn } from "@/components/ui/cn";

export const metadata: Metadata = { title: "Reports" };

const ORDER = ["applications", "summary", "pipeline", "hr", "time", "source", "panel", "applicants"];
const SHORT: Record<string, { label: string; icon: ReactNode }> = {
  applications: { label: "Applications", icon: <Inbox aria-hidden /> },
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
  const key = typeof sp.r === "string" && Object.hasOwn(REPORTS, sp.r) ? sp.r : "applications";
  const scope = await visiblePositionIds(user);
  const table = key === "applications" ? null : await REPORTS[key](scope);

  return (
    <>
      <PageHeader
        title="Reports"
        description={
          key === "applications"
            ? "Every application and where it stands. Tick the ones you want, then export them to Excel. With none ticked, the whole filtered list is exported."
            : "Charts first, full figures underneath. Every report exports to Excel, CSV and a print-ready PDF in DU format."
        }
        actions={
          key === "applications" && (
            <Button type="submit" form={EXPORT_FORM}>
              <FileSpreadsheet aria-hidden /> Export Selected
            </Button>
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

      {table ? (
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
        </div>
      ) : (
        <ApplicationsList scope={scope} searchParams={sp} />
      )}
    </>
  );
}
