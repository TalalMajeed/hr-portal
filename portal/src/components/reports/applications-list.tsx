import Link from "next/link";
import { asc, inArray } from "drizzle-orm";
import { Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { positions } from "@/lib/db/schema";
import { APPLICATION_SORTS, SOURCES, applicationFilterQuery, findApplications, readApplicationFilters } from "@/lib/applicant-data";
import { APPLICATION_STATUS, LIST_STATUS } from "@/lib/constants";
import { formatShortDate, formatTime } from "@/lib/format";
import { SelectAll } from "@/components/shortlisting/select-all";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { ApplicationStatusBadge, ListStatusBadge } from "@/components/ui/status-badge";
import { TableCard, TD, TH, THead, TR } from "@/components/ui/table";

const PAGE_SIZE = 25;
const BASE = "/admin/reports";

/** The form around the list. The Export Selected button in the page header submits it. */
export const EXPORT_FORM = "export-applications";

/** Every application the user can see, across posts, with filters and ordering (I9). */
export async function ApplicationsList({ scope, searchParams }: { scope: number[] | null; searchParams: Record<string, string | string[] | undefined> }) {
  const f = readApplicationFilters(searchParams);
  const rows = await findApplications(scope, f);
  const posts = await db
    .select({ id: positions.id, code: positions.code, title: positions.title })
    .from(positions)
    .where(scope ? inArray(positions.id, scope) : undefined)
    .orderBy(asc(positions.code));

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(searchParams.page)) || 1));
  const first = (page - 1) * PAGE_SIZE;
  const shown = rows.slice(first, first + PAGE_SIZE);
  const filtered = Object.entries(f).some(([k, v]) => k !== "sort" && v);
  const hrefFor = (n: number) => {
    const query = applicationFilterQuery(f, n > 1 ? { page: String(n) } : {});
    return query ? `${BASE}?${query}` : BASE;
  };
  const options = (map: Record<string, string>) =>
    Object.entries(map).map(([k, label]) => (
      <option key={k} value={k}>
        {label}
      </option>
    ));
  const labels = (map: Record<string, { label: string }>) => Object.fromEntries(Object.entries(map).filter(([k]) => k !== "draft").map(([k, v]) => [k, v.label]));

  return (
    <div className="grid gap-4">
      {/* The key makes the boxes start again from the address when it changes. */}
      <form key={applicationFilterQuery(f)} method="get" action={BASE} className="grid gap-4 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Job post" htmlFor="post" className="sm:col-span-2">
          <Select id="post" name="post" defaultValue={f.post || ""}>
            <option value="">All job posts</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} {p.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Submitted from (PKT)" htmlFor="from">
          <Input id="from" name="from" type="datetime-local" defaultValue={f.from} />
        </Field>
        <Field label="Submitted to (PKT)" htmlFor="to">
          <Input id="to" name="to" type="datetime-local" defaultValue={f.to} />
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={f.status}>
            <option value="">Any status</option>
            {options(labels(APPLICATION_STATUS))}
          </Select>
        </Field>
        <Field label="List" htmlFor="list">
          <Select id="list" name="list" defaultValue={f.list}>
            <option value="">Any list</option>
            {options(labels(LIST_STATUS))}
          </Select>
        </Field>
        <Field label="Source" htmlFor="source">
          <Select id="source" name="source" defaultValue={f.source}>
            <option value="">Any source</option>
            {options(SOURCES)}
          </Select>
        </Field>
        <Field label="Order by" htmlFor="sort">
          <Select id="sort" name="sort" defaultValue={f.sort}>
            {options(APPLICATION_SORTS)}
          </Select>
        </Field>
        <Field label="Search" htmlFor="q" className="sm:col-span-2 lg:col-span-3">
          <Input id="q" name="q" type="search" defaultValue={f.q} placeholder="Name, email or application number" />
        </Field>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className={buttonClass("secondary")}>
            <Search aria-hidden /> Search
          </button>
        </div>
      </form>

      {/* A new page or filter starts with nothing ticked. The filters go along, for when nothing is. */}
      <form id={EXPORT_FORM} key={`list-${page}-${applicationFilterQuery(f)}`} method="get" action="/api/export/applicant-data" className="min-w-0">
        {[...new URLSearchParams(applicationFilterQuery(f))].map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {rows.length === 0 ? (
          <EmptyState title={filtered ? "No applications match these filters" : "No applications yet"}>
            {filtered ? "Try another job post or a wider date range." : "Applications appear here as soon as candidates submit them."}
          </EmptyState>
        ) : (
          <TableCard icon={<Users />} title="Applications" description={`${first + 1} to ${first + shown.length} of ${rows.length}. ${APPLICATION_SORTS[f.sort]}.`} minWidth={900}>
            <THead>
              <tr>
                <TH className="w-10">
                  <SelectAll label="Select all on this page" />
                </TH>
                <TH>Applicant</TH>
                <TH>Job post</TH>
                <TH>Submitted</TH>
                <TH>Current stage</TH>
                <TH>List and status</TH>
              </tr>
            </THead>
            <tbody>
              {shown.map(({ app, position, candidate, stage }) => (
                <TR key={app.id} href={`/admin/applications/${app.id}`}>
                  <TD>
                    <input type="checkbox" name="ids" value={app.id} aria-label={`Select ${candidate.name}, ${app.appNo}`} className="mt-1 size-[18px] cursor-pointer accent-teal" />
                  </TD>
                  <TD>
                    <Link href={`/admin/applications/${app.id}`} className="font-semibold">
                      {candidate.name}
                    </Link>
                    <p className="whitespace-nowrap text-sm text-muted">{app.appNo}</p>
                  </TD>
                  <TD>
                    {position.title}
                    <p className="whitespace-nowrap text-sm text-muted">{position.code}</p>
                  </TD>
                  <TD className="whitespace-nowrap tabular-nums">
                    {formatShortDate(app.submittedAt)}
                    <p className="text-sm text-muted">{formatTime(app.submittedAt)} PKT</p>
                  </TD>
                  <TD className="font-medium">{stage.label}</TD>
                  <TD>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ListStatusBadge status={app.listStatus} />
                      <ApplicationStatusBadge status={app.status} />
                    </div>
                  </TD>
                </TR>
              ))}
            </tbody>
          </TableCard>
        )}
      </form>
      <Pagination page={page} pages={pages} hrefFor={hrefFor} />
    </div>
  );
}
