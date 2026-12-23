import { and, asc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { CalendarCheck, CalendarClock, CalendarPlus, Check, Minus, Send, ShieldAlert, Stamp, UserPlus, UserRoundX, Users, X } from "lucide-react";
import { db } from "@/lib/db";
import { applications, conflicts, panelAvailability, panelMembers, panels, panelSlots, users } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth";
import { approvalsRequired } from "@/lib/workflow";
import { ROUND_LABELS } from "@/lib/constants";
import { formatDateTime, formatShortDate } from "@/lib/format";
import {
  addMemberAction,
  addSlotAction,
  deleteSlotAction,
  panelApprovalAction,
  removeMemberAction,
  replaceMemberAction,
  sendInvitesAction,
  sendPollAction,
  setChairAction,
  setFinalSlotAction,
} from "@/actions/panels";
import { PanelThread } from "./panel-thread";
import { Card, CardBody, CardHeader, HeaderText } from "@/components/ui/card";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { TableCard, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import type { Tone } from "@/lib/constants";

const INVITE: Record<string, { label: string; tone: Tone }> = {
  not_sent: { label: "Not invited", tone: "neutral" },
  pending: { label: "Invited", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "danger" },
  replaced: { label: "Replaced", tone: "neutral" },
};

const TIME: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Waiting", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  declined: { label: "Can't make it", tone: "danger" },
};

const PANEL_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "neutral" },
  pending_approval: { label: "With the ED", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
};

/** One panel: members, invitations, replacements, ED approval, the availability poll, the meeting time and the thread. */
export async function PanelCard({ panel, user }: { panel: typeof panels.$inferSelect; user: SessionUser }) {
  const members = (await db
    .select({ m: panelMembers, u: users })
    .from(panelMembers)
    .innerJoin(users, eq(users.id, panelMembers.userId))
    .where(eq(panelMembers.panelId, panel.id))
    .orderBy(asc(panelMembers.id))
    );
  const active = members.filter((r) => r.m.inviteStatus !== "replaced");
  const directory = (await db.select().from(users).where(and(eq(users.role, "panel"), eq(users.active, true))).orderBy(asc(users.name)));
  const available = directory.filter((d) => !members.some((r) => r.u.id === d.id));
  const slots = (await db.select().from(panelSlots).where(eq(panelSlots.panelId, panel.id)).orderBy(asc(panelSlots.startsAt)));
  const marks = slots.length
    ? (await db.select().from(panelAvailability).where(inArray(panelAvailability.slotId, slots.map((s) => s.id))))
    : [];
  const declared = (await db
    .select({ c: conflicts, panelist: users.name, appNo: applications.appNo, candidateId: applications.candidateId })
    .from(conflicts)
    .innerJoin(users, eq(users.id, conflicts.userId))
    .innerJoin(applications, eq(applications.id, conflicts.applicationId))
    .where(and(eq(conflicts.panelId, panel.id), eq(conflicts.hasConflict, true)))
    );
  const candidateNames = new Map(
    declared.length
      ? (await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, declared.map((d) => d.candidateId)))).map((u) => [u.id, u.name])
      : [],
  );
  const notInvited = active.filter((r) => r.m.inviteStatus === "not_sent").length;
  const isApprover = ["ed", "super_admin"].includes(user.role);
  const approvals = await approvalsRequired();
  const s = PANEL_STATUS[panel.status];
  const memberCols = active.filter((r) => r.m.inviteStatus === "accepted" || r.m.inviteStatus === "pending");
  const accepted = active.filter((r) => r.m.inviteStatus === "accepted");
  const finalSlot = slots.find((x) => x.id === panel.finalSlotId);
  const now = new Date().toISOString();
  const upcoming = slots.filter((x) => x.startsAt > now);
  const confirmedCount = accepted.filter((r) => r.m.timeStatus === "confirmed").length;

  const title = panel.name || `${ROUND_LABELS[panel.round]} panel`;
  const directoryPicker = (id: string) =>
    available.length ? (
      <Select id={id} name="userId" required>
        {available.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} ({d.external ? "external" : "internal"}
            {d.discipline ? `, ${d.discipline}` : ""})
          </option>
        ))}
      </Select>
    ) : (
      <Notice tone="warning">
        Everyone in the directory is already on this panel. <Link href="/admin/panelists">Add a panelist</Link> first.
      </Notice>
    );

  return (
    <section id={`panel-${panel.id}`} className="grid scroll-mt-20 gap-3" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <HeaderText icon={<Users />} title={title} description={`${ROUND_LABELS[panel.round]} · ${active.length} member${active.length === 1 ? "" : "s"}`} />
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Badge tone={s.tone}>{s.label}</Badge>
          {panel.status === "draft" && (
            <DialogButton
              variant="secondary"
              size="sm"
              label={
                <>
                  <Stamp aria-hidden /> {approvals ? "Send to ED" : "Confirm panel"}
                </>
              }
              title={approvals ? "Send this panel for approval" : "Confirm this panel"}
              description={approvals ? "The Executive Director approves the panel before interviews are scheduled." : "Then you can schedule interviews with it."}
              icon={<Stamp />}
              modalSize="sm"
            >
              <ModalBody>
                <ActionForm action={panelApprovalAction} className="grid gap-4" closeOnSuccess>
                  <input type="hidden" name="panelId" value={panel.id} />
                  <input type="hidden" name="intent" value="submit" />
                  <p className="text-base text-muted">
                    {active.length} member{active.length === 1 ? "" : "s"} on the panel. You can still invite members and collect availability afterwards.
                  </p>
                  <div>
                    <SubmitButton pendingText="Sending…">{approvals ? "Send panel to ED for approval" : "Confirm panel"}</SubmitButton>
                  </div>
                </ActionForm>
              </ModalBody>
            </DialogButton>
          )}
        </div>
      </div>

      {panel.status === "pending_approval" &&
        (isApprover ? (
          <Card>
            <CardHeader title="Your approval is needed" description="Approve this panel, or return it to HR with a comment." icon={<Stamp />} />
            <CardBody>
              <ActionForm action={panelApprovalAction} className="grid gap-3">
                <input type="hidden" name="panelId" value={panel.id} />
                <Field label="Comment" htmlFor={`pa-comment-${panel.id}`} hint="Needed when you return it">
                  <Textarea placeholder="For example: Add one external member from another university" id={`pa-comment-${panel.id}`} name="comment" rows={2} />
                </Field>
                <div className="flex max-w-full flex-wrap gap-2">
                  <SubmitButton name="intent" value="approve">
                    Approve panel
                  </SubmitButton>
                  <SubmitButton name="intent" value="return" variant="secondary">
                    Return to HR
                  </SubmitButton>
                </div>
              </ActionForm>
            </CardBody>
          </Card>
        ) : (
          <Notice>Waiting for the Executive Director to approve this panel.</Notice>
        ))}

      <TableCard
        title="Members"
        description="The invitation email links to the terms of reference, the rubric and the candidate files."
        icon={<Users />}
        actions={
          <>
            {notInvited > 0 && (
              <DialogButton
                size="sm"
                label={
                  <>
                    <Send aria-hidden /> Send {notInvited} invitation{notInvited === 1 ? "" : "s"}
                  </>
                }
                title={`Invite ${notInvited} member${notInvited === 1 ? "" : "s"}`}
                description="Each person gets an email with their secure link and can accept or decline."
                icon={<Send />}
                modalSize="sm"
              >
                <ModalBody>
                  <ActionForm action={sendInvitesAction} className="grid gap-4" closeOnSuccess>
                    <input type="hidden" name="panelId" value={panel.id} />
                    <ul className="grid gap-1 text-base">
                      {active
                        .filter((r) => r.m.inviteStatus === "not_sent")
                        .map((r) => (
                          <li key={r.m.id}>
                            {r.u.name} <span className="text-muted">{r.u.email}</span>
                          </li>
                        ))}
                    </ul>
                    <div>
                      <SubmitButton pendingText="Sending…">Send invitations</SubmitButton>
                    </div>
                  </ActionForm>
                </ModalBody>
              </DialogButton>
            )}
            <DialogButton
              variant="secondary"
              size="sm"
              label={
                <>
                  <UserPlus aria-hidden /> Add member
                </>
              }
              title="Add a panel member"
              description={`Pick someone from the directory for the ${title.toLowerCase()}.`}
              icon={<UserPlus />}
            >
              <ModalBody>
                <ActionForm action={addMemberAction} className="grid gap-4" closeOnSuccess>
                  <input type="hidden" name="panelId" value={panel.id} />
                  <Field label="Panelist" htmlFor={`add-${panel.id}`} hint="Missing someone? Add them on the Panelists page first.">
                    {directoryPicker(`add-${panel.id}`)}
                  </Field>
                  <Checkbox name="isChair" label="Make this person the chair" hint="The first member added becomes the chair by default." />
                  {available.length > 0 && (
                    <div>
                      <SubmitButton pendingText="Adding…">Add member</SubmitButton>
                    </div>
                  )}
                </ActionForm>
              </ModalBody>
            </DialogButton>
          </>
        }
      >
        <THead>
          <tr>
            <TH>Member</TH>
            <TH>Invitation</TH>
            {finalSlot && <TH>Meeting time</TH>}
            <TH className="text-right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {members.length === 0 && (
            <tr>
              <td colSpan={finalSlot ? 4 : 3} className="px-4 py-6 text-center text-base text-muted">
                No members yet. Use Add member to pick people from the directory.
              </td>
            </tr>
          )}
          {members.map(({ m, u }) => (
            <TR key={m.id} className={m.inviteStatus === "replaced" ? "opacity-70" : undefined}>
              <TD>
                <p className="font-semibold">
                  {u.name} {m.isChair && <Badge tone="teal" className="ml-1">Chair</Badge>}
                </p>
                <p className="text-sm text-muted">
                  {[u.designation, u.organisation].filter(Boolean).join(", ")} · {u.external ? "External" : "Internal"}
                </p>
              </TD>
              <TD>
                <Badge tone={INVITE[m.inviteStatus].tone}>{INVITE[m.inviteStatus].label}</Badge>
                {m.respondedAt && <p className="mt-1 text-sm text-muted">{formatShortDate(m.respondedAt)}</p>}
                {m.declineReason && <p className="mt-1 text-sm">Reason: {m.declineReason}</p>}
                {m.inviteStatus === "replaced" && <p className="mt-1 text-sm">Replaced: {m.replaceReason}</p>}
              </TD>
              {finalSlot && (
                <TD>
                  {m.inviteStatus === "accepted" ? (
                    <>
                      <Badge tone={TIME[m.timeStatus].tone}>{TIME[m.timeStatus].label}</Badge>
                      {m.timeNote && <p className="mt-1 text-sm">{m.timeNote}</p>}
                    </>
                  ) : (
                    <span className="text-sm text-muted">Not asked</span>
                  )}
                </TD>
              )}
              <TD>
                <div className="flex max-w-full flex-wrap justify-end gap-2">
                  {!m.isChair && m.inviteStatus !== "replaced" && m.inviteStatus !== "declined" && (
                    <ActionForm action={setChairAction} showSuccess={false}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <SubmitButton size="sm" variant="ghost">
                        Make chair
                      </SubmitButton>
                    </ActionForm>
                  )}
                  {m.inviteStatus === "not_sent" && (
                    <ActionForm action={removeMemberAction} showSuccess={false}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <ConfirmButton question="Remove?" confirmText="Remove">
                        Remove
                      </ConfirmButton>
                    </ActionForm>
                  )}
                  {m.inviteStatus === "declined" && (
                    <DialogButton
                      variant="secondary"
                      size="sm"
                      label={
                        <>
                          <UserRoundX aria-hidden /> Replace
                        </>
                      }
                      title={`Replace ${u.name}`}
                      description="The replacement is invited straight away. The reason is kept on record."
                      icon={<UserRoundX />}
                    >
                      <ModalBody>
                        <ActionForm action={replaceMemberAction} className="grid gap-4" closeOnSuccess>
                          <input type="hidden" name="memberId" value={m.id} />
                          <Field label="Replacement" htmlFor={`rep-${m.id}`}>
                            {directoryPicker(`rep-${m.id}`)}
                          </Field>
                          <Field label="Reason" htmlFor={`rep-reason-${m.id}`} required>
                            <Input placeholder="For example: Declined, travelling that week" id={`rep-reason-${m.id}`} name="reason" defaultValue={m.declineReason ? `Declined: ${m.declineReason}` : ""} required />
                          </Field>
                          {available.length > 0 && (
                            <div>
                              <SubmitButton pendingText="Replacing…">Replace and invite</SubmitButton>
                            </div>
                          )}
                        </ActionForm>
                      </ModalBody>
                    </DialogButton>
                  )}
                </div>
              </TD>
            </TR>
          ))}
        </tbody>
      </TableCard>

      <TableCard
        title="Availability poll"
        description={
          finalSlot
            ? `Meeting time: ${formatDateTime(finalSlot.startsAt)} PKT. ${confirmedCount} of ${accepted.length} confirmed.`
            : panel.pollSentAt
              ? `Poll sent ${formatShortDate(panel.pollSentAt)}. Members who haven't answered get one reminder after two days. Times are in PKT.`
              : "Offer slots, then send the poll; members tick the ones they can attend. Times are in PKT."
        }
        icon={<CalendarClock />}
        actions={
          <>
            {upcoming.length > 0 && !finalSlot && (
              <DialogButton
                size="sm"
                variant={panel.pollSentAt ? "secondary" : "primary"}
                label={
                  <>
                    <Send aria-hidden /> {panel.pollSentAt ? "Send poll again" : "Send poll"}
                  </>
                }
                title="Send the availability poll"
                description="Each member who has accepted gets an email listing the slots, with a link to mark the ones they can attend."
                icon={<Send />}
                modalSize="sm"
              >
                <ModalBody>
                  <ActionForm action={sendPollAction} className="grid gap-4" closeOnSuccess>
                    <input type="hidden" name="panelId" value={panel.id} />
                    <p className="text-base text-muted">
                      {upcoming.length} upcoming slot{upcoming.length === 1 ? "" : "s"} to {accepted.length} member{accepted.length === 1 ? "" : "s"} who{" "}
                      {accepted.length === 1 ? "has" : "have"} accepted.
                      {accepted.length < active.length ? " Members who accept later see the slots on their panel page." : ""}
                    </p>
                    <div>
                      <SubmitButton pendingText="Sending…">Send poll</SubmitButton>
                    </div>
                  </ActionForm>
                </ModalBody>
              </DialogButton>
            )}
          <DialogButton
            variant="secondary"
            size="sm"
            label={
              <>
                <CalendarPlus aria-hidden /> Add slot
              </>
            }
            title="Offer a time slot"
            description="Members see it on their panel page and mark whether they can attend."
            icon={<CalendarPlus />}
            modalSize="sm"
          >
            <ModalBody>
              <ActionForm action={addSlotAction} className="grid gap-4" closeOnSuccess>
                <input type="hidden" name="panelId" value={panel.id} />
                <Field label="Date and time (PKT)" htmlFor={`slot-${panel.id}`} required>
                  <Input id={`slot-${panel.id}`} name="startsAt" type="datetime-local" required />
                </Field>
                <Field label="Length in minutes" htmlFor={`slot-dur-${panel.id}`} hint="Between 15 and 240">
                  <Input placeholder="45" id={`slot-dur-${panel.id}`} name="durationMin" type="number" inputMode="numeric" min={15} max={240} step={5} defaultValue={45} />
                </Field>
                <div>
                  <SubmitButton pendingText="Adding…">Add slot</SubmitButton>
                </div>
              </ActionForm>
            </ModalBody>
          </DialogButton>
          </>
        }
      >
        <THead>
          <tr>
            <TH>Slot (PKT)</TH>
            {memberCols.map(({ u }) => (
              <TH key={u.id} className="text-center">
                {u.name.split(" ").slice(-1)[0]}
              </TH>
            ))}
            <TH className="text-right">Available</TH>
            <TH>
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {slots.length === 0 && (
            <tr>
              <td colSpan={memberCols.length + 3} className="px-4 py-6 text-center text-base text-muted">
                No slots offered yet. Use Add slot to start the poll.
              </td>
            </tr>
          )}
          {slots.map((slot) => {
            const yes = memberCols.filter(({ u }) => marks.some((x) => x.slotId === slot.id && x.userId === u.id && x.available)).length;
            return (
              <TR key={slot.id}>
                <TD className="whitespace-nowrap">
                  {formatDateTime(slot.startsAt)}
                  <p className="text-sm text-muted">{slot.durationMin} minutes</p>
                </TD>
                {memberCols.map(({ u }) => {
                  const mark = marks.find((x) => x.slotId === slot.id && x.userId === u.id);
                  return (
                    <TD key={u.id} className="text-center">
                      {!mark ? (
                        <Minus className="mx-auto size-5 text-muted" aria-label="No answer" />
                      ) : mark.available ? (
                        <Check className="mx-auto size-5 text-success" aria-label="Available" />
                      ) : (
                        <X className="mx-auto size-5 text-danger" aria-label="Not available" />
                      )}
                    </TD>
                  );
                })}
                <TD className="text-right tabular-nums">
                  <Badge tone={yes === memberCols.length && yes > 0 ? "success" : yes ? "warning" : "neutral"}>
                    {yes} of {memberCols.length}
                  </Badge>
                </TD>
                <TD>
                  {slot.id === panel.finalSlotId ? (
                    <div className="flex justify-end">
                      <Badge tone="teal">
                        <CalendarCheck className="size-3.5" aria-hidden /> Meeting time
                      </Badge>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {slot.startsAt <= now ? (
                        <span className="text-sm text-muted">Past</span>
                      ) : (
                      <DialogButton
                        size="sm"
                        variant="secondary"
                        label="Pick this time"
                        title="Set the meeting time"
                        description={`${formatDateTime(slot.startsAt)} PKT, ${slot.durationMin} minutes. ${yes} of ${memberCols.length} said they can attend.`}
                        icon={<CalendarCheck />}
                        modalSize="sm"
                      >
                        <ModalBody>
                          <ActionForm action={setFinalSlotAction} className="grid gap-4" closeOnSuccess>
                            <input type="hidden" name="slotId" value={slot.id} />
                            <p className="text-base text-muted">
                              {finalSlot
                                ? "This replaces the current meeting time. Members get an updated calendar invitation and are asked to confirm again."
                                : "Each member who has accepted gets a calendar invitation and is asked to confirm. Anyone who hasn't confirmed after a day gets one reminder."}
                            </p>
                            <div>
                              <SubmitButton pendingText="Sending…">Set time and send invitations</SubmitButton>
                            </div>
                          </ActionForm>
                        </ModalBody>
                      </DialogButton>
                      )}
                      <ActionForm action={deleteSlotAction} showSuccess={false}>
                        <input type="hidden" name="slotId" value={slot.id} />
                        <ConfirmButton variant="ghost" question="Remove slot?" confirmText="Remove">
                          Remove
                        </ConfirmButton>
                      </ActionForm>
                    </div>
                  )}
                </TD>
              </TR>
            );
          })}
        </tbody>
      </TableCard>

      <PanelThread panelId={panel.id} viewerId={user.id} anchor={`panel-${panel.id}-messages`} />

      {declared.length > 0 && (
        <Card>
          <CardHeader title="Conflicts of interest" description="Declared by panel members. They are excluded from these candidates." icon={<ShieldAlert />} />
          <CardBody>
            <ul className="grid gap-2">
              {declared.map((d) => (
                <li key={d.c.id} className="text-base">
                  <span className="font-medium">{d.panelist}</span> with {candidateNames.get(d.candidateId)} ({d.appNo}): {d.c.note}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </section>
  );
}
