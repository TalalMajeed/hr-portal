import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { FileCheck2, FileText, Inbox, ListChecks, ListFilter, Search, SlidersHorizontal, Star, UserPlus, UserRoundCheck, UserRoundX, Users } from "lucide-react";
import { db } from "@/lib/db";
import { applications, reviewAssignments, users, type ListStatus } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { positionForPage } from "@/lib/access";
import { isEligible } from "@/lib/eligibility";
import { getDoc } from "@/lib/positions";
import { weightedTotal } from "@/lib/scoring";
import { experienceYears, highestLevel } from "@/lib/screening";
import { average, formatShortDate, round1, spread } from "@/lib/format";
import { APPLICATION_STATUS, DEGREE_LEVELS, LIST_STATUS, STAFF_ROLES, degreeLabel } from "@/lib/constants";
import { addReviewerAction, bulkApplicationsAction } from "@/actions/shortlisting";
import { Stat, StatGrid } from "@/components/ui/stat";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TableCard, TD, TH, THead, TR } from "@/components/ui/table";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Checkbox, Field, FormGrid, Input, Select } from "@/components/ui/field";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ApplicationStatusBadge, EligibilityBadge, ListStatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectAll } from "@/components/shortlisting/select-all";
import { currentJob } from "@/lib/candidate-details";
import { approvalsRequired } from "@/lib/workflow";
import { ShortlistConfirm } from "@/components/shortlisting/shortlist-confirm";
import { ShortlistApproval } from "@/components/shortlisting/shortlist-approval";

export const metadata: Metadata = { title: "Applications" };

const MOVE_LABELS: Record<ListStatus, string> = {
  short: "Shortlist",
  reserve: "Reserve list",
  long: "Long list",
  not_shortlisted: "Not shortlisted",
  pending: "Back to not screened",
};

const SORTS = {
  submitted_desc: "Newest first",
  submitted_asc: "Oldest first",
  name: "Name",
  score: "Reviewer score",
  experience: "Experience",
} as const;

function one(v: string | string[] | undefined) {
  return typeof v === "string" ? v : "";
}

export default async function ApplicationsPage({ params, searchParams }: PageProps<"/admin/positions/[id]/applications">) {
  const user = await requireUser(STAFF_ROLES);
  const { id } = await params;
  const position = await positionForPage(user, id);
  const sp = await searchParams;
  const f = {
    q: one(sp.q).toLowerCase(),
    status: one(sp.status),
    list: one(sp.list),
    level: one(sp.level),
    exp: one(sp.exp),
    from: one(sp.from),
    to: one(sp.to),
    elig: one(sp.elig),
    source: one(sp.source),
    dup: one(sp.dup),
    sort: (one(sp.sort) || "submitted_desc") as keyof typeof SORTS,
  };

  const rows = (await db
    .select({ app: applications, candidate: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.candidateId))
    .where(and(eq(applications.positionId, position.id), ne(applications.status, "draft")))
    .orderBy(asc(applications.submittedAt))
    );
  const appIds = rows.map((r) => r.app.id);
  const reviews = appIds.length
    ? (await db
        .select({ ra: reviewAssignments, reviewer: users })
        .from(reviewAssignments)
        .innerJoin(users, eq(users.id, reviewAssignments.reviewerId))
        .where(inArray(reviewAssignments.applicationId, appIds))
        )
    : [];
  const items = (await getDoc(position.id, "rubric"))?.shortlisting ?? [];
  const duplicateTargets = new Set(rows.map((r) => r.app.duplicateOfId).filter(Boolean));

  const enriched = rows.map(({ app, candidate }) => {
    const snap = app.snapshot;
    const edu = snap?.profile.education ?? [];
    const exp = snap?.profile.experience ?? [];
    const mine = reviews.filter((r) => r.ra.applicationId === app.id);
    const totals = mine.filter((r) => r.ra.submittedAt).map((r) => weightedTotal(r.ra.scores, items)).filter((n): n is number => n !== null);
    return {
      app,
      candidate,
      level: highestLevel(edu),
      years: experienceYears(exp),
      field: snap?.profile.field ?? "",
      // The short form asks only for the current job, so its years don't add up to a career.
      work: snap?.profile.field ? (snap.profile.notWorking ? "Not working" : [currentJob(exp)?.designation, currentJob(exp)?.employer].filter(Boolean).join(", ")) : "",
      cv: snap?.documents.find((d) => d.kind === "cv"),
      eligible: isEligible(app),
      assigned: mine.length,
      reviewed: totals.length,
      avg: average(totals),
      sd: spread(totals),
      duplicate: !!app.duplicateOfId || duplicateTargets.has(app.id),
    };
  });

  const approvals = await approvalsRequired();
  const toTell = enriched.filter((r) => r.app.listStatus === "short" && ["applied", "under_review"].includes(r.app.status)).length;
  // Older and agency applications may lack a background or carry a criteria check: show only columns with something in them.
  const hasBackground = enriched.some((r) => r.level || r.years);
  const hasYears = enriched.some((r) => r.years && !r.work);
  const hasCriteria = enriched.some((r) => r.app.eligibility?.items.length);

  // D8 summary sheet
  const summary = {
    received: enriched.length,
    screenedOut: enriched.filter((r) => !r.eligible || r.app.listStatus === "not_shortlisted").length,
    reviewed: enriched.filter((r) => r.reviewed > 0).length,
    shortlisted: enriched.filter((r) => r.app.listStatus === "short").length,
    reserve: enriched.filter((r) => r.app.listStatus === "reserve").length,
    withdrawn: enriched.filter((r) => r.app.status === "withdrawn").length,
  };

  const filtered = enriched
    .filter((r) => {
      if (f.q && !`${r.candidate.name} ${r.app.appNo} ${r.candidate.email}`.toLowerCase().includes(f.q)) return false;
      if (f.status && r.app.status !== f.status) return false;
      if (f.list && r.app.listStatus !== f.list) return false;
      if (f.level && r.level < Number(f.level)) return false;
      if (f.exp && r.years < Number(f.exp)) return false;
      if (f.from && (r.app.submittedAt ?? "") < f.from) return false;
      if (f.to && (r.app.submittedAt ?? "").slice(0, 10) > f.to) return false;
      if (f.elig === "met" && !r.eligible) return false;
      if (f.elig === "not_met" && r.eligible) return false;
      if (f.source && r.app.source !== f.source) return false;
      if (f.dup === "1" && !r.duplicate) return false;
      return true;
    })
    .sort((a, b) => {
      switch (f.sort) {
        case "submitted_asc":
          return (a.app.submittedAt ?? "").localeCompare(b.app.submittedAt ?? "");
        case "name":
          return a.candidate.name.localeCompare(b.candidate.name);
        case "score":
          return (b.avg ?? -1) - (a.avg ?? -1);
        case "experience":
          return b.years - a.years;
        default:
          return (b.app.submittedAt ?? "").localeCompare(a.app.submittedAt ?? "");
      }
    });

  const reviewerList = (await db.select().from(users).where(and(eq(users.role, "reviewer"), eq(users.active, true))).orderBy(asc(users.name)));
  const anyFilter = Object.entries(f).some(([k, v]) => k !== "sort" && v);
  const base = `/admin/positions/${position.id}/applications`;
  const moreCount = [f.status, f.level, f.exp, f.from, f.to, f.source, f.dup].filter(Boolean).length;
  const moreOpen = moreCount > 0;

  return (
    <div className="grid gap-6">
      <StatGrid>
        <Stat icon={<Inbox />} tone="neutral" label="Received" value={summary.received} hint={summary.withdrawn ? `${summary.withdrawn} withdrawn` : "All submitted applications"} />
        <Stat icon={<UserRoundX />} tone="warning" label="Screened out" value={summary.screenedOut} hint="Not eligible or not shortlisted" />
        <Stat icon={<FileCheck2 />} label="Reviewed" value={summary.reviewed} hint="At least one score in" />
        <Stat icon={<Star />} tone="success" label="Shortlisted" value={summary.shortlisted} hint={`${summary.reserve} on the reserve list`} />
      </StatGrid>

      {approvals ? <ShortlistApproval positionId={position.id} shortCount={summary.shortlisted} user={user} /> : <ShortlistConfirm positionId={position.id} toTell={toTell} />}

      <form method="get" action={base} className="rounded-xl border border-line bg-white p-4">
        <div className={`grid gap-3 sm:grid-cols-2 ${hasCriteria ? "lg:grid-cols-[2fr_1fr_1fr_1fr_auto]" : "lg:grid-cols-[2fr_1fr_1fr_auto]"}`}>
          <Input id="q" name="q" type="search" defaultValue={one(sp.q)} placeholder="Search name, email or number" aria-label="Search" />
          <Select id="list" name="list" defaultValue={f.list} aria-label="List">
            <option value="">Any list</option>
            {Object.entries(LIST_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          {hasCriteria && (
            <Select id="elig" name="elig" defaultValue={f.elig} aria-label="Eligibility">
              <option value="">Any eligibility</option>
              <option value="met">Meets criteria</option>
              <option value="not_met">Does not meet criteria</option>
            </Select>
          )}
          <Select id="sort" name="sort" defaultValue={f.sort} aria-label="Sort by">
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                Sort: {v}
              </option>
            ))}
          </Select>
          <div className="flex max-w-full flex-wrap gap-2 sm:col-span-2 lg:col-span-1">
            <button type="submit" className={buttonClass("primary")}>
              <Search aria-hidden /> Search
            </button>
            {anyFilter && (
              <ButtonLink href={base} variant="ghost">
                Clear
              </ButtonLink>
            )}
          </div>
        </div>
        <details className="group mt-3" open={moreOpen}>
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1 text-base font-medium text-teal hover:bg-tint [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal className="size-4" aria-hidden />
            More filters
            {moreCount > 0 && <Badge tone="teal">{moreCount} on</Badge>}
          </summary>
          <div className="mt-3 grid gap-4 border-t border-hairline pt-4">
            <FormGrid cols={3}>
              <Field label="Status" htmlFor="status">
                <Select id="status" name="status" defaultValue={f.status}>
                  <option value="">Any status</option>
                  {Object.entries(APPLICATION_STATUS)
                    .filter(([k]) => k !== "draft")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="Qualification at least" htmlFor="level">
                <Select id="level" name="level" defaultValue={f.level}>
                  <option value="">Any</option>
                  {DEGREE_LEVELS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {(hasYears || f.exp) && (
                <Field label="Experience at least (years)" htmlFor="exp">
                  <Input placeholder="For example: 5" id="exp" name="exp" type="number" min={0} step={1} inputMode="numeric" defaultValue={f.exp} />
                </Field>
              )}
              <Field label="Submitted from" htmlFor="from">
                <Input id="from" name="from" type="date" defaultValue={f.from} />
              </Field>
              <Field label="Submitted to" htmlFor="to">
                <Input id="to" name="to" type="date" defaultValue={f.to} />
              </Field>
              <Field label="Source" htmlFor="source">
                <Select id="source" name="source" defaultValue={f.source}>
                  <option value="">Any source</option>
                  <option value="direct">Direct</option>
                  <option value="agency">Agency</option>
                  <option value="referral">Referral</option>
                </Select>
              </Field>
            </FormGrid>
            <Checkbox name="dup" value="1" defaultChecked={f.dup === "1"} label="Only possible duplicates" />
          </div>
        </details>
      </form>

      {enriched.length === 0 ? (
        <EmptyState title="No applications yet">Applications appear here as soon as candidates submit them.</EmptyState>
      ) : (
        <ActionForm action={bulkApplicationsAction} className="grid gap-4">
          <input type="hidden" name="positionId" value={position.id} />
          {filtered.length === 0 ? (
            <EmptyState title="No applications match these filters" action={<ButtonLink href={base} variant="secondary">Clear filters</ButtonLink>} />
          ) : (
            <TableCard
              icon={<Users />}
              title="Applications"
              description={`Showing ${filtered.length} of ${enriched.length}. Tick applications, then sort them below.`}
              minWidth={720}
            >
              <THead>
                <tr>
                  <TH className="w-10">
                    <SelectAll />
                  </TH>
                  <TH>Candidate</TH>
                  <TH>CV</TH>
                  {hasBackground && <TH>Background</TH>}
                  {hasCriteria && <TH>Eligibility</TH>}
                  <TH>List and status</TH>
                  <TH className="text-right">Reviews</TH>
                </tr>
              </THead>
              <tbody>
                {filtered.map((r) => (
                  <TR key={r.app.id} href={`/admin/applications/${r.app.id}`}>
                    <TD>
                      <input type="checkbox" name="ids" value={r.app.id} aria-label={`Select ${r.candidate.name}`} className="mt-1 size-[18px] cursor-pointer accent-teal" />
                    </TD>
                    <TD>
                      <Link href={`/admin/applications/${r.app.id}`} className="font-semibold">
                        {r.candidate.name}
                      </Link>{" "}
                      {r.duplicate && <Badge tone="warning">Possible duplicate</Badge>}
                      <p className="text-sm text-muted">
                        <span className="whitespace-nowrap">{r.app.appNo}</span> · <span className="whitespace-nowrap">{formatShortDate(r.app.submittedAt)}</span>
                      </p>
                    </TD>
                    <TD>
                      {r.cv ? (
                        <a href={`/api/files/${r.cv.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium">
                          <FileText className="size-4" aria-hidden /> Open CV
                        </a>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </TD>
                    {hasBackground && (
                      <TD>
                        {r.level ? degreeLabel(String(r.level)) : <span className="text-muted">No degree entered</span>}
                        {r.field && <p className="text-sm text-muted">{r.field}</p>}
                        {r.work ? <p className="text-sm text-muted">{r.work}</p> : <p className="whitespace-nowrap text-sm text-muted tabular-nums">{r.years.toFixed(1)} years of experience</p>}
                      </TD>
                    )}
                    {hasCriteria && (
                      <TD>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <EligibilityBadge passed={r.eligible} overridden={!!r.app.eligibilityOverride} />
                          </div>
                        <p className="mt-1 text-sm capitalize text-muted">{r.app.source}</p>
                      </TD>
                    )}
                    <TD>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ListStatusBadge status={r.app.listStatus} />
                        <ApplicationStatusBadge status={r.app.status} />
                      </div>
                    </TD>
                    <TD className="text-right tabular-nums">
                      <span className="whitespace-nowrap">
                        {r.reviewed} of {r.assigned}
                      </span>
                      {r.avg !== null && (
                        <p className="text-sm text-muted">
                          <span className="whitespace-nowrap">avg {round1(r.avg)}</span> <span className="whitespace-nowrap">spread {round1(r.sd)}</span>
                        </p>
                      )}
                    </TD>
                  </TR>
                ))}
              </tbody>
            </TableCard>
          )}

          <Card>
            <CardHeader icon={<ListChecks />} title="Sort the ticked applications" description="No email goes out at this step." />
            <CardBody className="grid gap-3">
              <Field label="Reason" htmlFor="reason" hint={approvals ? "Required for not shortlisted. HR only; candidates never see it." : "Optional. HR only; candidates never see it."}>
                <Input placeholder="Say why, briefly" id="reason" name="reason" />
              </Field>
              <div className="flex flex-wrap gap-2">
                {(["short", "reserve", "long", "not_shortlisted", "pending"] as ListStatus[]).map((k) => (
                  <SubmitButton key={k} name="listStatus" value={k} variant={k === "short" ? "primary" : "secondary"} pendingText="Moving…">
                    {MOVE_LABELS[k]}
                  </SubmitButton>
                ))}
              </div>
            </CardBody>
          </Card>
          <details className="group">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1 text-base font-medium text-teal hover:bg-tint [&::-webkit-details-marker]:hidden">
              <UserRoundCheck className="size-4" aria-hidden /> Ask a reviewer to score them (optional)
            </summary>
            <div className="mt-3">
            <Card>
              <CardHeader icon={<UserRoundCheck />} title="Assign ticked applications to reviewers" description="Each reviewer scores against the shortlisting rubric." />
              <CardBody className="grid gap-3">
                {reviewerList.length === 0 ? (
                  <p className="text-muted">No reviewers yet. Add one with the button under this box.</p>
                ) : (
                  <fieldset className="grid gap-2 sm:grid-cols-2">
                    <legend className="mb-1.5 text-sm font-medium">Reviewers</legend>
                    {reviewerList.map((r) => (
                      <Checkbox
                        key={r.id}
                        name="reviewerIds"
                        value={r.id}
                        label={`${r.name}${r.external ? " (external)" : ""}`}
                        hint={[r.designation, r.organisation].filter(Boolean).join(", ")}
                      />
                    ))}
                  </fieldset>
                )}
                <div>
                  <SubmitButton name="intent" value="assign" variant="secondary" pendingText="Assigning…">
                    Assign ticked applications
                  </SubmitButton>
                </div>
              </CardBody>
            </Card>
            </div>
          </details>
        </ActionForm>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <p className="flex min-w-0 items-center gap-2 text-base text-muted">
          <ListFilter className="size-4 shrink-0" aria-hidden />
          Need someone who isn&apos;t on the reviewer list? External reviewers get a secure link by email and don&apos;t need an account.
        </p>
        <DialogButton
          variant="secondary"
          label={
            <>
              <UserPlus aria-hidden /> Add a reviewer
            </>
          }
          title="Add a reviewer"
          description="They appear in the reviewer list straight away."
          icon={<UserPlus />}
        >
          <ActionForm action={addReviewerAction} closeOnSuccess>
            <input type="hidden" name="positionId" value={position.id} />
            <ModalBody className="grid gap-4">
              <FormGrid>
                <Field label="Name" htmlFor="rv-name" required>
                  <Input placeholder="For example: Dr. Imran Qadir" id="rv-name" name="name" required />
                </Field>
                <Field label="Email" htmlFor="rv-email" required>
                  <Input placeholder="name@example.com" id="rv-email" name="email" type="email" required />
                </Field>
                <Field label="Designation" htmlFor="rv-designation">
                  <Input placeholder="For example: Associate Professor" id="rv-designation" name="designation" />
                </Field>
                <Field label="Organisation" htmlFor="rv-org">
                  <Input placeholder="For example: NUST" id="rv-org" name="organisation" />
                </Field>
              </FormGrid>
              <Checkbox name="external" defaultChecked label="External reviewer" hint="Works through a secure link instead of a password" />
              <div className="flex justify-end">
                <SubmitButton pendingText="Adding…">
                  <UserPlus aria-hidden /> Add reviewer
                </SubmitButton>
              </div>
            </ModalBody>
          </ActionForm>
        </DialogButton>
      </div>
    </div>
  );
}
