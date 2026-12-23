import type { Metadata } from "next";
import { Users } from "lucide-react";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { adverts, applications, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { advertIsOpen } from "@/lib/candidate";
import { DEGREE_LEVELS } from "@/lib/constants";
import { closingText } from "@/lib/closing";
import { formatShortDate } from "@/lib/format";
import { ACCEPT_ATTR } from "@/lib/uploads";
import { uploadAgencyCandidateAction } from "@/actions/agency";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ApplicationStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { AgencyCandidateButton } from "@/components/candidate/agency-form";

export const metadata: Metadata = { title: "Add candidates" };

export default async function AgencyPositionPage({ params }: PageProps<"/agency/[positionId]">) {
  const user = await requireUser(["agency"]);
  const { positionId } = await params;
  const row = (await db
    .select({ p: positions, a: adverts })
    .from(positions)
    .innerJoin(adverts, eq(adverts.positionId, positions.id))
    .where(eq(positions.id, Number(positionId)))
    )[0];
  if (!row || !row.a.publishedAt) notFound();
  const { p, a } = row;
  const open = advertIsOpen(a);
  const uploads = (await db
    .select({ app: applications, candidate: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.candidateId))
    .where(and(eq(applications.positionId, p.id), eq(applications.agencyId, user.id)))
    .orderBy(desc(applications.id))
    );

  const addButton = <AgencyCandidateButton positionId={p.id} action={uploadAgencyCandidateAction} levels={DEGREE_LEVELS} accept={ACCEPT_ATTR} />;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Open positions", href: "/agency" }, { label: p.code }]}
        title={p.title}
        description={`${[p.department, p.grade].filter(Boolean).join(" · ")} · ${closingText(a.closingAt)}`}
      />
      <div className="grid gap-5">
        {!open && (
          <Notice tone="warning" title="This position is closed">
            You can no longer add candidates. The ones you added are listed below.
          </Notice>
        )}
        {uploads.length === 0 ? (
          <EmptyState title="You haven't added anyone for this position yet" action={open ? addButton : undefined}>
            Add a candidate with their CV. DU checks each one against the post&apos;s criteria.
          </EmptyState>
        ) : (
          <TableCard
            icon={<Users />}
            title={`Your candidates (${uploads.length})`}
            description="Everyone you have put forward for this position."
            actions={open ? addButton : undefined}
            minWidth={560}
          >
            <THead>
              <tr>
                <TH>Candidate</TH>
                <TH>Application number</TH>
                <TH>Added</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <tbody>
              {uploads.map(({ app, candidate }) => (
                <TR key={app.id}>
                  <TD className="min-w-48">
                    <span className="font-semibold">{candidate.name}</span>
                    <span className="block text-sm text-muted">{candidate.phone}</span>
                    {app.duplicateOfId && (
                      <Badge tone="warning" className="mt-1">
                        Possible duplicate
                      </Badge>
                    )}
                  </TD>
                  <TD className="whitespace-nowrap tabular-nums">{app.appNo}</TD>
                  <TD className="whitespace-nowrap">{formatShortDate(app.submittedAt)}</TD>
                  <TD>
                    <ApplicationStatusBadge status={app.status} />
                  </TD>
                </TR>
              ))}
            </tbody>
          </TableCard>
        )}
      </div>
    </>
  );
}
