import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications, conflicts, consensus, events, panelAvailability, panelMembers, panels, panelSlots, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { panelApplicationIds } from "@/lib/access";
import { getDoc } from "@/lib/positions";
import { scoreSheet } from "@/lib/evaluations";
import { ROUND_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { SCORE_MAX } from "@/lib/scoring";
import { declareConflictAction, respondTimeAction, saveAvailabilityAction } from "@/actions/panels";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EventStatusBadge } from "@/components/ui/status-badge";
import { InviteResponse } from "@/components/panels/invite-response";
import { ConsensusForm } from "@/components/evaluations/consensus-form";
import { PanelThread } from "@/components/panels/panel-thread";
import { CalendarCheck, CalendarClock, CalendarPlus } from "lucide-react";

export const metadata: Metadata = { title: "Panel" };

export default async function PanelPage({ params }: PageProps<"/panel/panels/[panelId]">) {
  const user = await requireUser(["panel"]);
  const { panelId } = await params;
  const panel = (await db.select().from(panels).where(eq(panels.id, Number(panelId))))[0];
  if (!panel) notFound();
  const member = (await db
    .select()
    .from(panelMembers)
    .where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.userId, user.id), ne(panelMembers.inviteStatus, "replaced")))
    .orderBy(desc(panelMembers.id))
    )[0];
  if (!member) notFound();
  const position = (await db.select().from(positions).where(eq(positions.id, panel.positionId)))[0]!;
  await audit(user.id, "viewed", "panel", panel.id);

  const header = (
    <PageHeader
      crumbs={[{ label: "My panels", href: "/panel" }, { label: ROUND_LABELS[panel.round] }]}
      title={position.title}
      description={`${ROUND_LABELS[panel.round]} panel · ${position.department}${member.isChair ? " · You are the chair" : ""}`}
    />
  );
  if (member.inviteStatus !== "accepted") {
    return (
      <>
        {header}
        <Card>
          <CardHeader title={member.inviteStatus === "declined" ? "You declined this invitation" : "Please respond to the invitation"} />
          <CardBody>{member.inviteStatus === "pending" || member.inviteStatus === "not_sent" ? <InviteResponse panelId={panel.id} /> : <p className="text-muted">Thank you for letting us know.</p>}</CardBody>
        </Card>
      </>
    );
  }

  const tor = await getDoc(position.id, "tor_committee");
  const items = (await getDoc(position.id, "rubric"))?.[panel.round] ?? [];
  const slots = (await db.select().from(panelSlots).where(eq(panelSlots.panelId, panel.id)).orderBy(asc(panelSlots.startsAt)));
  const finalSlot = slots.find((s) => s.id === panel.finalSlotId);
  const myMarks = slots.length
    ? (await db.select().from(panelAvailability).where(and(eq(panelAvailability.userId, user.id), inArray(panelAvailability.slotId, slots.map((s) => s.id)))))
    : [];
  const panelEvents = (await db.select().from(events).where(and(eq(events.panelId, panel.id), ne(events.status, "cancelled"))).orderBy(asc(events.startsAt)));
  const candidateRows = (await db
    .select({ app: applications, candidate: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.candidateId))
    .where(
      and(
        eq(applications.positionId, position.id),
        panel.round === "interview"
          ? or(eq(applications.listStatus, "short"), inArray(applications.id, panelEvents.length ? panelEvents.map((e) => e.applicationId) : [-1]))
          : inArray(applications.id, panelEvents.length ? panelEvents.map((e) => e.applicationId) : [-1]),
      ),
    )
    .orderBy(asc(users.name))
    );
  const declarations = (await db.select().from(conflicts).where(and(eq(conflicts.panelId, panel.id), eq(conflicts.userId, user.id))));
  const visible = new Set(await panelApplicationIds(user.id));
  const sheet = member.isChair ? await scoreSheet(position.id, panel.round) : null;
  const cons = member.isChair ? (await db.select().from(consensus).where(and(eq(consensus.positionId, position.id), eq(consensus.round, panel.round))))[0] ?? null : null;

  return (
    <>
      {header}
      <div className="grid gap-6">
        {finalSlot && (
          <Card>
            <span id="meeting-time" className="block scroll-mt-20" />
            <CardHeader
              icon={<CalendarCheck />}
              title="Meeting time"
              description="HR picked this time from the poll. Please confirm, or tell HR if you can't make it."
              actions={
                <Badge tone={member.timeStatus === "confirmed" ? "success" : member.timeStatus === "declined" ? "danger" : "warning"}>
                  {member.timeStatus === "confirmed" ? "You confirmed" : member.timeStatus === "declined" ? "You can't make it" : "Waiting for you"}
                </Badge>
              }
            />
            <CardBody className="grid gap-4">
              <div>
                <p className="text-lg font-semibold text-ink">{formatDateTime(finalSlot.startsAt)} PKT</p>
                <p className="text-base text-muted">{finalSlot.durationMin} minutes</p>
                {member.timeNote && <p className="mt-1 text-base">Your note: {member.timeNote}</p>}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {member.timeStatus !== "confirmed" && (
                  <ActionForm action={respondTimeAction}>
                    <input type="hidden" name="panelId" value={panel.id} />
                    <input type="hidden" name="response" value="confirm" />
                    <SubmitButton size="sm" pendingText="Confirming…">
                      I can attend
                    </SubmitButton>
                  </ActionForm>
                )}
                <ButtonLink href={`/api/panels/${panel.id}/ics`} size="sm" variant="secondary">
                  <CalendarPlus aria-hidden /> Add to my calendar
                </ButtonLink>
              </div>
              {member.timeStatus !== "declined" && (
                <details>
                  <summary className="cursor-pointer text-base font-semibold text-teal">I can&apos;t make this time</summary>
                  <ActionForm action={respondTimeAction} className="mt-3 grid gap-3 sm:max-w-md">
                    <input type="hidden" name="panelId" value={panel.id} />
                    <input type="hidden" name="response" value="decline" />
                    <Field label="Why, or a time that works" htmlFor="time-note" required>
                      <Input id="time-note" name="note" required maxLength={500} placeholder="For example: Teaching until 2 pm; any time after 3 pm works" />
                    </Field>
                    <p className="text-sm text-muted">This goes to HR and the panel on the messages thread below.</p>
                    <div>
                      <SubmitButton size="sm" variant="secondary" pendingText="Sending…">
                        Tell HR
                      </SubmitButton>
                    </div>
                  </ActionForm>
                </details>
              )}
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader title="Candidates" description="Declare any conflict of interest before you open a candidate's file." />
          <CardBody className="p-0 sm:p-0">
            <span id="candidates" />
            {candidateRows.length === 0 ? (
              <p className="px-5 py-5 text-muted sm:px-6">Candidates appear here once the shortlist is approved.</p>
            ) : (
              <ul className="divide-y divide-line">
                {candidateRows.map(({ app, candidate }) => {
                  const d = declarations.find((x) => x.applicationId === app.id);
                  const ev = panelEvents.filter((e) => e.applicationId === app.id);
                  return (
                    <li key={app.id} className="grid gap-3 px-5 py-4 sm:px-6">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold">{candidate.name}</p>
                          <p className="text-sm text-muted">{app.appNo}</p>
                          {ev.map((e) => (
                            <p key={e.id} className="mt-1 flex flex-wrap items-center gap-2 text-base">
                              {formatDateTime(e.startsAt)} PKT <EventStatusBadge status={e.status} />
                            </p>
                          ))}
                        </div>
                        {d ? <Badge tone={d.hasConflict ? "danger" : "success"}>{d.hasConflict ? "Conflict declared" : "No conflict"}</Badge> : <Badge tone="warning">Declaration needed</Badge>}
                      </div>
                      {d?.hasConflict ? (
                        <p className="text-base text-muted">You won&apos;t see or score this candidate. {d.note}</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {d && visible.has(app.id) && (
                            <ButtonLink href={`/panel/candidates/${app.id}`} variant="secondary" size="sm">
                              Open file
                            </ButtonLink>
                          )}
                          {d &&
                            ev
                              .filter((e) => e.status !== "declined")
                              .map((e) => (
                                <ButtonLink key={e.id} href={`/panel/evaluate/${e.id}`} size="sm">
                                  Evaluate
                                </ButtonLink>
                              ))}
                        </div>
                      )}
                      {!d?.hasConflict && (
                        <details open={!d}>
                          <summary className="cursor-pointer text-base font-semibold text-teal">{d ? "Change declaration" : "Declare conflict of interest"}</summary>
                          <ActionForm action={declareConflictAction} className="mt-3 grid gap-3">
                            <input type="hidden" name="panelId" value={panel.id} />
                            <input type="hidden" name="applicationId" value={app.id} />
                            <fieldset className="grid gap-2 sm:grid-cols-2">
                              <legend className="mb-1 text-base font-medium">Do you have a conflict of interest with {candidate.name}?</legend>
                              <label className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 has-[:checked]:border-teal has-[:checked]:bg-tint">
                                <input type="radio" name="conflict" value="no" defaultChecked={d ? !d.hasConflict : false} required className="size-[18px] accent-teal" />
                                No conflict
                              </label>
                              <label className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 has-[:checked]:border-teal has-[:checked]:bg-tint">
                                <input type="radio" name="conflict" value="yes" className="size-[18px] accent-teal" />
                                Yes, I have a conflict
                              </label>
                            </fieldset>
                            <Field label="Details (needed for a conflict)" htmlFor={`coi-${app.id}`} hint="For example: former PhD student, co-author, relative">
                              <Input placeholder="Explain the conflict" id={`coi-${app.id}`} name="note" />
                            </Field>
                            <div>
                              <SubmitButton size="sm">Save declaration</SubmitButton>
                            </div>
                          </ActionForm>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <span id="availability" className="block scroll-mt-20" />
          <CardHeader
            icon={<CalendarClock />}
            title="Your availability"
            description={finalSlot ? "The poll is closed: HR has set the meeting time above." : "Tick every slot you can attend. Times are Pakistan time (PKT)."}
          />
          <CardBody>
            {finalSlot ? (
              <p className="text-base text-muted">
                You marked {myMarks.filter((m) => m.available).length} of {slots.length} slot{slots.length === 1 ? "" : "s"} as possible.
              </p>
            ) : slots.length === 0 ? (
              <p className="text-muted">HR hasn&apos;t offered any slots yet.</p>
            ) : (
              <ActionForm action={saveAvailabilityAction} className="grid gap-3">
                <input type="hidden" name="panelId" value={panel.id} />
                <div className="grid gap-2 sm:grid-cols-2">
                  {slots.map((s) => {
                    const mark = myMarks.find((m) => m.slotId === s.id);
                    return (
                      <label key={s.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-line bg-white px-3 has-[:checked]:border-teal has-[:checked]:bg-tint">
                        <input type="checkbox" name="slotIds" value={s.id} defaultChecked={mark?.available ?? false} className="size-5 accent-teal" />
                        <span>
                          <span className="block text-base font-medium">{formatDateTime(s.startsAt)}</span>
                          <span className="block text-sm text-muted">{s.durationMin} minutes</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div>
                  <SubmitButton>Save availability</SubmitButton>
                </div>
              </ActionForm>
            )}
          </CardBody>
        </Card>

        <PanelThread panelId={panel.id} viewerId={user.id} anchor="messages" />

        <Card>
          <CardHeader title="Terms of reference" />
          <CardBody>
            <span id="tors" />
            <p className="whitespace-pre-line">{tor?.body || "Not added yet."}</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Evaluation rubric" description={`Used for the ${ROUND_LABELS[panel.round].toLowerCase()} form`} />
          <CardBody>
            <span id="rubric" />
            {items.length === 0 ? (
              <p className="text-muted">Not set yet.</p>
            ) : (
              <ul className="grid gap-2">
                {items.map((i) => (
                  <li key={i.key} className="flex flex-wrap justify-between gap-2 rounded-lg bg-off px-3 py-2">
                    <span className="font-medium">{i.label}</span>
                    <span className="text-base text-muted">
                      weight {i.weight}% · out of {SCORE_MAX}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {sheet && (
          <Card>
            <CardHeader title="Panel consensus" description="As chair, record the agreed ranking and sign it off for the Selection Board." />
            <CardBody>
              <ConsensusForm
                positionId={position.id}
                round={panel.round}
                rows={sheet.rows.map((r) => ({ appId: r.app.id, name: r.candidate.name, total: r.total, rank: r.rank }))}
                existing={cons}
                canEdit
                isChair
                chairName={user.name}
              />
              <p className="mt-3 text-base">
                <Link href="/panel">Back to my panels</Link>
              </p>
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
