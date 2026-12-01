import type { Metadata } from "next";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { Briefcase, CheckCircle2, Clock, Copy, Star, Upload, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { adverts, applications, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { formatDate, formatShortDate, relativeDays } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Stat, StatGrid } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { ApplicationStatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Open positions" };

export default async function AgencyHome() {
  const user = await requireUser(["agency"]);
  const now = new Date().toISOString();
  const open = await db
    .select({ p: positions, a: adverts })
    .from(adverts)
    .innerJoin(positions, eq(positions.id, adverts.positionId))
    .where(and(eq(adverts.status, "published"), gt(adverts.closingAt, now)))
    .orderBy(asc(adverts.closingAt));
  const mine = await db
    .select({ app: applications, name: users.name, title: positions.title, code: positions.code })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.candidateId))
    .innerJoin(positions, eq(positions.id, applications.positionId))
    .where(eq(applications.agencyId, user.id))
    .orderBy(desc(applications.createdAt));
  const countFor = (id: number) => mine.filter((m) => m.app.positionId === id).length;
  const inReview = mine.filter((m) => ["applied", "under_review"].includes(m.app.status)).length;
  const shortlisted = mine.filter((m) => m.app.listStatus === "short" || m.app.listStatus === "reserve").length;
  const selected = mine.filter((m) => m.app.status === "selected").length;
  const duplicates = mine.filter((m) => m.app.duplicateOfId).length;

  return (
    <>
      <PageHeader title="Open positions" description={`Upload candidates you have sourced for ${user.organisation || "your agency"}. Each one is tagged with your agency as the source.`} />
      <div className="grid gap-6">
        <StatGrid>
          <Stat label="Uploaded" value={mine.length} hint={`${open.length} ${open.length === 1 ? "position" : "positions"} open now`} icon={<Upload />} />
          <Stat label="In review" value={inReview} hint="Applied or under review" icon={<Clock />} tone="neutral" />
          <Stat label="Shortlisted" value={shortlisted} hint="Shortlist or reserve list" icon={<Star />} tone="sand" />
          <Stat label="Selected" value={selected} hint={duplicates ? `${duplicates} flagged as duplicates` : "No duplicates flagged"} icon={<CheckCircle2 />} tone="success" />
        </StatGrid>

        <Card>
          <CardHeader icon={<Briefcase />} title="Positions you can fill" description="Closing soonest first" />
          {open.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No positions are open right now">When DU publishes a position it appears here.</EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {open.map(({ p, a }) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink">{p.title}</p>
                      <Badge tone={p.type === "faculty" ? "teal" : "sand"}>{p.type === "faculty" ? "Faculty" : "Administrative"}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">
                      {p.code} · {p.department} · closes {formatDate(a.closingAt)} ({relativeDays(a.closingAt)}) · {countFor(p.id)} uploaded by you
                    </p>
                  </div>
                  <ButtonLink href={`/agency/${p.id}`} size="sm">
                    <UserPlus aria-hidden /> Add candidate
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={<Users />} title="Your recent uploads" description={mine.length ? `${Math.min(mine.length, 10)} most recent of ${mine.length}` : "Nothing uploaded yet"} />
          {mine.length === 0 ? (
            <p className="px-5 py-4 text-muted">Candidates you add appear here with their status.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {mine.slice(0, 10).map((m) => (
                <li key={m.app.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-sm text-muted">
                      {m.title} · {m.app.appNo} · added {formatShortDate(m.app.createdAt)}
                    </p>
                  </div>
                  <div className="flex max-w-full flex-wrap items-center gap-2">
                    {m.app.duplicateOfId && (
                      <Badge tone="warning">
                        <Copy className="size-3.5" aria-hidden /> Possible duplicate
                      </Badge>
                    )}
                    <ApplicationStatusBadge status={m.app.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
