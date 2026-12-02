import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { ArrowRight, CheckCircle2, ClipboardCheck, ClipboardList, Clock, FileText } from "lucide-react";
import { db } from "@/lib/db";
import { applications, positions, reviewAssignments, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { firstName, formatShortDate } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Stat, StatGrid } from "@/components/ui/stat";

export const metadata: Metadata = { title: "My reviews" };

export default async function ReviewListPage() {
  const user = await requireUser(["reviewer"]);
  const rows = await db
    .select({ ra: reviewAssignments, app: applications, position: positions, candidate: users })
    .from(reviewAssignments)
    .innerJoin(applications, eq(applications.id, reviewAssignments.applicationId))
    .innerJoin(positions, eq(positions.id, applications.positionId))
    .innerJoin(users, eq(users.id, applications.candidateId))
    .where(eq(reviewAssignments.reviewerId, user.id))
    .orderBy(asc(positions.title), asc(reviewAssignments.id));

  const byPosition = new Map<number, { title: string; code: string; rows: typeof rows }>();
  for (const r of rows) {
    const g = byPosition.get(r.position.id) ?? { title: r.position.title, code: r.position.code, rows: [] };
    g.rows.push(r);
    byPosition.set(r.position.id, g);
  }
  const done = rows.filter((r) => r.ra.submittedAt).length;
  const open = rows.length - done;
  const inProgress = rows.filter((r) => !r.ra.submittedAt && Object.keys(r.ra.scores ?? {}).length > 0).length;
  const next = rows.find((r) => !r.ra.submittedAt && Object.keys(r.ra.scores ?? {}).length > 0) ?? rows.find((r) => !r.ra.submittedAt);
  const pct = rows.length ? Math.round((done / rows.length) * 100) : 0;

  return (
    <>
      <PageHeader
        title="My reviews"
        description="Score each application against the position's rubric and add your remarks."
        actions={
          next ? (
            <ButtonLink href={`/review/${next.ra.id}`}>
              Score next <ArrowRight aria-hidden />
            </ButtonLink>
          ) : undefined
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="Nothing to review yet">DU HR will email you when applications are assigned to you.</EmptyState>
      ) : (
        <div className="grid gap-6">
          <StatGrid>
            <Stat label="Assigned" value={rows.length} hint={`${byPosition.size} ${byPosition.size === 1 ? "position" : "positions"}`} icon={<ClipboardList />} />
            <Stat label="To score" value={open} hint={inProgress ? `${inProgress} started` : "None started"} icon={<Clock />} tone={open ? "warning" : "neutral"} />
            <Stat label="Submitted" value={done} hint={`${pct}% done`} icon={<CheckCircle2 />} tone="success" />
            <Stat label="Next up" value={next ? firstName(next.candidate.name) : "All done"} hint={next ? next.app.appNo : "Thank you"} icon={<ClipboardCheck />} />
          </StatGrid>

          <Card>
            <CardBody className="grid gap-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-ink">Your progress</span>
                <span className="text-muted tabular-nums">
                  {done} of {rows.length} submitted
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-hairline" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Reviews submitted">
                <div className="h-full rounded-full bg-teal transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
            </CardBody>
          </Card>

          {[...byPosition.entries()].map(([pid, g]) => {
            const left = g.rows.filter((r) => !r.ra.submittedAt).length;
            return (
              <Card key={pid}>
                <CardHeader
                  icon={<FileText />}
                  title={g.title}
                  description={`${g.code} · ${left ? `${left} of ${g.rows.length} still to score` : "All submitted"}`}
                />
                <ul className="divide-y divide-hairline">
                  {g.rows.map((r) => {
                    const started = !r.ra.submittedAt && Object.keys(r.ra.scores ?? {}).length > 0;
                    return (
                      <li key={r.ra.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{r.candidate.name}</span>
                          <span className="block text-sm text-muted">
                            {r.app.appNo} · submitted {formatShortDate(r.app.submittedAt)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <Badge tone={r.ra.submittedAt ? "success" : started ? "teal" : "warning"}>
                            {r.ra.submittedAt ? "Submitted" : started ? "In progress" : "To score"}
                          </Badge>
                          <ButtonLink href={`/review/${r.ra.id}`} size="sm" variant={r.ra.submittedAt ? "secondary" : "primary"}>
                            {r.ra.submittedAt ? "View" : started ? "Continue" : "Score"}
                          </ButtonLink>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
