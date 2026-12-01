import type { Metadata } from "next";
import { desc, eq, inArray, isNotNull } from "drizzle-orm";
import { CalendarDays, CheckCircle2, FileDown, FileText, Gavel, Hourglass, Users } from "lucide-react";
import { db } from "@/lib/db";
import { applications, boardDecisions, boards, positions } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { formatDate, formatShortDate } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Stat, StatGrid } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { ButtonAnchor, ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Board packs" };

type Row = { p: typeof positions.$inferSelect; b: typeof boards.$inferSelect };

function PackRow({ r, candidates, decided }: { r: Row; candidates: number; decided: number }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-ink">{r.p.title}</p>
          <Badge tone={r.p.type === "faculty" ? "teal" : "sand"}>{r.p.type === "faculty" ? "Faculty" : "Administrative"}</Badge>
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <span>
            {r.p.code} · {r.p.department}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden />
            {r.b.meetingDate ? `Meeting ${formatDate(r.b.meetingDate)}` : `Pack ready ${formatDate(r.b.packGeneratedAt)}`}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" aria-hidden />
            {candidates} {candidates === 1 ? "candidate" : "candidates"}
          </span>
          {decided > 0 && <span>{decided} decided</span>}
        </p>
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        {r.b.edSignedOffAt ? <Badge tone="success">Signed off {formatDate(r.b.edSignedOffAt)}</Badge> : <Badge tone="warning">Awaiting decision</Badge>}
        <ButtonLink href={`/board/${r.p.id}`} size="sm" variant={r.b.edSignedOffAt ? "secondary" : "primary"}>
          Open pack
        </ButtonLink>
        <ButtonAnchor href={`/print/board/${r.p.id}`} target="_blank" size="sm" variant="secondary">
          <FileDown aria-hidden /> PDF
        </ButtonAnchor>
      </div>
    </li>
  );
}


export default async function BoardHome() {
  await requireUser(["board", "super_admin"]);
  const rows = (
    await db
      .select({ p: positions, b: boards })
      .from(boards)
      .innerJoin(positions, eq(positions.id, boards.positionId))
      .where(isNotNull(boards.packGeneratedAt))
      .orderBy(desc(boards.packGeneratedAt))
  ).filter((r) => r.p.stage === 10);

  const ids = rows.map((r) => r.p.id);
  const apps = ids.length ? await db.select({ positionId: applications.positionId, listStatus: applications.listStatus }).from(applications).where(inArray(applications.positionId, ids)) : [];
  const decisions = ids.length ? await db.select({ positionId: boardDecisions.positionId }).from(boardDecisions).where(inArray(boardDecisions.positionId, ids)) : [];
  const candidates = (id: number) => apps.filter((a) => a.positionId === id && (a.listStatus === "short" || a.listStatus === "reserve")).length;
  const decided = (id: number) => decisions.filter((d) => d.positionId === id).length;

  const waiting = rows.filter((r) => !r.b.edSignedOffAt);
  const done = rows.filter((r) => r.b.edSignedOffAt);
  const nextMeeting = waiting
    .map((r) => r.b.meetingDate)
    .filter(Boolean)
    .sort()[0];

  return (
    <>
      <PageHeader title="Selection Board packs" description="Read-only packs with the panel's recommendations. Contact HR to change anything." />
      {rows.length === 0 ? (
        <EmptyState title="No packs yet">HR will email you when a pack is ready.</EmptyState>
      ) : (
        <div className="grid gap-6">
          <StatGrid>
            <Stat label="Awaiting decision" value={waiting.length} hint="Packs to review" icon={<Hourglass />} tone={waiting.length ? "warning" : "neutral"} />
            <Stat label="Next meeting" value={nextMeeting ? formatShortDate(nextMeeting) : "None set"} hint={nextMeeting ? "Board meeting" : "HR sets the date"} icon={<CalendarDays />} />
            <Stat label="Decided" value={done.length} hint="Signed off by the ED" icon={<CheckCircle2 />} tone="success" />
            <Stat label="Candidates" value={rows.reduce((s, r) => s + candidates(r.p.id), 0)} hint="Across all packs" icon={<Users />} />
          </StatGrid>

          <Card>
            <CardHeader icon={<Gavel />} title="Waiting for the Board" description={waiting.length ? "Read each pack before the meeting" : "Nothing waiting"} />
            {waiting.length ? (
              <ul className="divide-y divide-hairline">
                {waiting.map((r) => (
                  <PackRow key={r.p.id} r={r} candidates={candidates(r.p.id)} decided={decided(r.p.id)} />
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-muted">You&apos;re all caught up.</p>
            )}
          </Card>

          {done.length > 0 && (
            <Card>
              <CardHeader icon={<FileText />} title="Decided" description="Signed-off packs, kept for reference" />
              <ul className="divide-y divide-hairline">
                {done.map((r) => (
                  <PackRow key={r.p.id} r={r} candidates={candidates(r.p.id)} decided={decided(r.p.id)} />
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
