import type { Metadata } from "next";
import { and, asc, eq, inArray } from "drizzle-orm";
import { CalendarCheck, CalendarClock, CalendarDays, ClipboardCheck, ListTodo, Mail, MapPin, Users, Video } from "lucide-react";
import { db } from "@/lib/db";
import { applications, conflicts, events, evaluations, panelAvailability, panelSlots, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { panelsForUser, panelApplicationIds } from "@/lib/access";
import { ROUND_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { declareConflictAction, respondTimeAction, saveAvailabilityAction } from "@/actions/panels";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Stat, StatGrid } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { EventStatusBadge } from "@/components/ui/status-badge";
import { ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { InviteResponse } from "@/components/panels/invite-response";
import { TodoItem, TodoList } from "@/components/dashboard/role-todo";

export const metadata: Metadata = { title: "My panels" };

export default async function PanelHome() {
  const user = await requireUser(["panel"]);
  const now = new Date().toISOString();
  const memberships = (await panelsForUser(user.id)).filter((m) => m.member.inviteStatus !== "replaced");
  const positionIds = [...new Set(memberships.map((m) => m.panel.positionId))];
  const posList = positionIds.length ? await db.select().from(positions).where(inArray(positions.id, positionIds)) : [];
  const posTitle = (id: number) => posList.find((p) => p.id === id)?.title ?? "Position";
  const visibleApps = await panelApplicationIds(user.id);
  const accepted = memberships.filter((m) => m.member.inviteStatus === "accepted");
  const acceptedIds = accepted.map((m) => m.panel.id);
  const pending = memberships.filter((m) => m.member.inviteStatus === "pending");

  // Sessions on my accepted panels, with candidates I'm allowed to see.
  const allSessions = acceptedIds.length
    ? await db
        .select({ e: events, name: users.name, appId: applications.id })
        .from(events)
        .innerJoin(applications, eq(applications.id, events.applicationId))
        .innerJoin(users, eq(users.id, applications.candidateId))
        .where(and(inArray(events.panelId, acceptedIds), inArray(events.status, ["invited", "confirmed", "reschedule_requested", "completed"])))
        .orderBy(asc(events.startsAt))
    : [];
  const sessions = allSessions.filter((s) => visibleApps.includes(s.e.applicationId));
  const mine = sessions.length ? await db.select().from(evaluations).where(and(eq(evaluations.panelistId, user.id), inArray(evaluations.eventId, sessions.map((s) => s.e.id)))) : [];
  const toEvaluate = sessions.filter((s) => (s.e.startsAt <= now || s.e.status === "completed") && mine.find((m) => m.eventId === s.e.id)?.status !== "submitted");
  const upcoming = sessions.filter((s) => s.e.startsAt > now && s.e.status !== "completed");

  // Availability still to mark: future slots on accepted panels with no answer from me.
  const slots = acceptedIds.length ? await db.select().from(panelSlots).where(inArray(panelSlots.panelId, acceptedIds)).orderBy(asc(panelSlots.startsAt)) : [];
  const futureSlots = slots.filter((s) => s.startsAt > now);
  const marks = futureSlots.length
    ? await db.select().from(panelAvailability).where(and(eq(panelAvailability.userId, user.id), inArray(panelAvailability.slotId, futureSlots.map((s) => s.id))))
    : [];
  const availabilityOwed = accepted.filter((m) => !m.panel.finalSlotId && futureSlots.some((s) => s.panelId === m.panel.id) && !futureSlots.some((s) => s.panelId === m.panel.id && marks.some((k) => k.slotId === s.id)));

  // Conflict declarations still owed: candidates scheduled on my panels I haven't answered for.
  const declared = acceptedIds.length ? await db.select().from(conflicts).where(and(eq(conflicts.userId, user.id), inArray(conflicts.panelId, acceptedIds))) : [];
  const conflictOwed: { panelId: number; appId: number; name: string }[] = [];
  for (const s of allSessions) {
    if (!s.e.panelId) continue;
    if (declared.some((d) => d.panelId === s.e.panelId && d.applicationId === s.appId)) continue;
    if (conflictOwed.some((c) => c.panelId === s.e.panelId && c.appId === s.appId)) continue;
    conflictOwed.push({ panelId: s.e.panelId, appId: s.appId, name: s.name });
  }

  // Meeting times HR has set that I haven't confirmed yet.
  const timeOwed = accepted
    .filter((m) => m.member.timeStatus === "pending")
    .map((m) => ({ ...m, slot: futureSlots.find((s) => s.id === m.panel.finalSlotId) }))
    .filter((m) => !!m.slot);

  const todoCount = pending.length + timeOwed.length + availabilityOwed.length + conflictOwed.length + toEvaluate.length;

  return (
    <>
      <PageHeader title="My panels" description="Everything you need to do as a panel member, in one place." />
      {memberships.length === 0 ? (
        <EmptyState title="No panel invitations yet">DU HR will email you when you are invited to a panel.</EmptyState>
      ) : (
        <div className="grid gap-6">
          <StatGrid>
            <Stat label="To do" value={todoCount} hint={todoCount ? "Listed below" : "You're all caught up"} icon={<ListTodo />} tone={todoCount ? "warning" : "success"} />
            <Stat label="Invitations" value={pending.length} hint="Waiting for your answer" icon={<Mail />} tone={pending.length ? "warning" : "neutral"} />
            <Stat label="To evaluate" value={toEvaluate.length} hint="Sessions held" icon={<ClipboardCheck />} tone={toEvaluate.length ? "warning" : "neutral"} />
            <Stat label="Upcoming" value={upcoming.length} hint="Sessions scheduled" icon={<CalendarDays />} />
          </StatGrid>

          <Card>
            <CardHeader icon={<ListTodo />} title="To do" description={todoCount ? `${todoCount} ${todoCount === 1 ? "thing needs" : "things need"} your attention` : "Nothing waiting for you"} />
            {todoCount === 0 ? (
              <CardBody>
                <p className="text-muted">You&apos;re all caught up. New invitations and evaluations appear here.</p>
              </CardBody>
            ) : (
              <TodoList>
                {pending.map(({ panel, member }) => (
                  <TodoItem
                    key={`inv-${panel.id}`}
                    icon={<Mail />}
                    tone="warning"
                    title={`Invitation: ${ROUND_LABELS[panel.round]} panel`}
                    meta={`${posTitle(panel.positionId)}${member.isChair ? " · You would chair it" : ""}`}
                  >
                    <InviteResponse panelId={panel.id} />
                  </TodoItem>
                ))}

                {toEvaluate.map((s) => {
                  const ev = mine.find((m) => m.eventId === s.e.id);
                  return (
                    <TodoItem
                      key={`ev-${s.e.id}`}
                      icon={<ClipboardCheck />}
                      tone="warning"
                      title={`Evaluate ${s.name}`}
                      meta={`${ROUND_LABELS[s.e.round]} · ${formatDateTime(s.e.startsAt)} PKT${ev?.status === "reopened" ? " · Reopened by the ED" : ev ? " · Draft saved" : ""}`}
                    >
                      <ButtonLink href={`/panel/evaluate/${s.e.id}`} size="sm">
                        {ev ? "Continue evaluation" : "Evaluate"}
                      </ButtonLink>
                    </TodoItem>
                  );
                })}

                {timeOwed.map(({ panel, slot }) => (
                  <TodoItem
                    key={`time-${panel.id}`}
                    icon={<CalendarCheck />}
                    title={`Confirm the meeting time: ${formatDateTime(slot!.startsAt)} PKT`}
                    meta={`${posTitle(panel.positionId)} · ${ROUND_LABELS[panel.round]} panel · ${slot!.durationMin} minutes`}
                  >
                    <div className="flex flex-wrap gap-2">
                      <ActionForm action={respondTimeAction}>
                        <input type="hidden" name="panelId" value={panel.id} />
                        <input type="hidden" name="response" value="confirm" />
                        <SubmitButton size="sm" pendingText="Confirming…">
                          I can attend
                        </SubmitButton>
                      </ActionForm>
                      <ButtonLink href={`/panel/panels/${panel.id}#meeting-time`} size="sm" variant="secondary">
                        I can&apos;t make it
                      </ButtonLink>
                    </div>
                  </TodoItem>
                ))}

                {availabilityOwed.map(({ panel }) => (
                  <TodoItem key={`av-${panel.id}`} icon={<CalendarClock />} title="Mark the slots you can attend" meta={`${posTitle(panel.positionId)} · ${ROUND_LABELS[panel.round]} panel`}>
                    <ActionForm action={saveAvailabilityAction} className="grid gap-3">
                      <input type="hidden" name="panelId" value={panel.id} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        {futureSlots
                          .filter((s) => s.panelId === panel.id)
                          .map((s) => (
                            <Checkbox key={s.id} name="slotIds" value={s.id} label={`${formatDateTime(s.startsAt)} PKT`} hint={`${s.durationMin} minutes`} />
                          ))}
                      </div>
                      <div>
                        <SubmitButton size="sm" pendingText="Saving…">
                          Save availability
                        </SubmitButton>
                      </div>
                    </ActionForm>
                  </TodoItem>
                ))}

                {conflictOwed.map((c) => (
                  <TodoItem key={`coi-${c.panelId}-${c.appId}`} icon={<Users />} title={`Any conflict of interest with ${c.name}?`} meta={`${posTitle(memberships.find((m) => m.panel.id === c.panelId)?.panel.positionId ?? 0)}. Declare before you see their file.`}>
                    <div className="flex flex-wrap items-start gap-2">
                      <ActionForm action={declareConflictAction}>
                        <input type="hidden" name="panelId" value={c.panelId} />
                        <input type="hidden" name="applicationId" value={c.appId} />
                        <input type="hidden" name="conflict" value="no" />
                        <SubmitButton size="sm" variant="secondary" pendingText="Saving…">
                          No conflict
                        </SubmitButton>
                      </ActionForm>
                      <details className="w-full sm:w-auto">
                        <summary className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-sm font-medium text-danger hover:bg-danger-tint">I have a conflict</summary>
                        <ActionForm action={declareConflictAction} className="mt-2 grid gap-2 sm:w-80">
                          <input type="hidden" name="panelId" value={c.panelId} />
                          <input type="hidden" name="applicationId" value={c.appId} />
                          <input type="hidden" name="conflict" value="yes" />
                          <Field label="What is the conflict?" htmlFor={`coi-${c.panelId}-${c.appId}`}>
                            <Input id={`coi-${c.panelId}-${c.appId}`} name="note" placeholder="For example: former PhD student" required />
                          </Field>
                          <div>
                            <SubmitButton size="sm" variant="danger" pendingText="Saving…">
                              Declare conflict
                            </SubmitButton>
                          </div>
                        </ActionForm>
                      </details>
                    </div>
                  </TodoItem>
                ))}
              </TodoList>
            )}
          </Card>

          <Card>
            <CardHeader icon={<CalendarDays />} title="Upcoming sessions" description="Times are Pakistan time (PKT)" />
            {upcoming.length === 0 ? (
              <CardBody>
                <p className="text-muted">No sessions scheduled yet.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-hairline">
                {upcoming.map((s) => (
                  <li key={s.e.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{s.name}</p>
                      <p className="text-sm text-muted">
                        {ROUND_LABELS[s.e.round]} · {posTitle(s.e.positionId)} · {formatDateTime(s.e.startsAt)} PKT · {s.e.durationMin} min
                      </p>
                      {s.e.mode === "in_person" && s.e.venue && (
                        <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                          <MapPin className="size-3.5" aria-hidden /> {s.e.venue}
                        </p>
                      )}
                    </div>
                    <div className="flex max-w-full flex-wrap items-center gap-2">
                      <EventStatusBadge status={s.e.status} />
                      {s.e.mode === "online" && s.e.meetingUrl && (
                        <ButtonAnchor href={s.e.meetingUrl} target="_blank" rel="noreferrer" size="sm">
                          <Video aria-hidden /> Join meeting
                        </ButtonAnchor>
                      )}
                      <ButtonLink href={`/panel/candidates/${s.appId}`} size="sm" variant="secondary">
                        Candidate file
                      </ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={<Users />} title="My panels" description="Terms of reference, rubric, availability and candidates" />
            <ul className="divide-y divide-hairline">
              {memberships.map(({ panel, member }) => (
                <li key={panel.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{posTitle(panel.positionId)}</p>
                    <p className="text-sm text-muted">
                      {ROUND_LABELS[panel.round]} panel{member.isChair ? " · You are the chair" : ""}
                      {member.inviteStatus === "declined" && member.declineReason ? ` · Declined: ${member.declineReason}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={member.inviteStatus === "accepted" ? "success" : member.inviteStatus === "declined" ? "danger" : "warning"}>
                      {member.inviteStatus === "accepted" ? "Accepted" : member.inviteStatus === "declined" ? "Declined" : "Waiting for you"}
                    </Badge>
                    {member.inviteStatus === "accepted" && (
                      <ButtonLink href={`/panel/panels/${panel.id}`} size="sm" variant="secondary">
                        Open panel
                      </ButtonLink>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
