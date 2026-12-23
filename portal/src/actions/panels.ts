"use server";

import { cleanPhone } from "@/lib/phone";
import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { approvals, conflicts, panelAvailability, panelMembers, panelMessages, panels, panelSlots, positions, users, type PanelRound } from "@/lib/db/schema";
import { assertUser, newToken, type SessionUser } from "@/lib/auth";
import { canManagePosition } from "@/lib/access";
import { approvalsRequired } from "@/lib/workflow";
import { audit } from "@/lib/audit";
import { appUrl, sendTemplate } from "@/lib/email";
import { setStage } from "@/lib/positions";
import { panelLink } from "@/lib/scheduling";
import { activeMembers, memberPanelLink, roundName, sendAvailabilityPoll, sendMeetingTime, staffPanelLink } from "@/lib/panels";
import { PANEL_ROUNDS, ROUND_LABELS, STAFF_ROLES } from "@/lib/constants";
import { pktInputToIso } from "@/lib/format";
import { bool, done, fail, num, safe, str, type ActionState } from "@/lib/action-state";

const MANAGERS = STAFF_ROLES;

async function panelFor(user: SessionUser, panelId: number) {
  const panel = (await db.select().from(panels).where(eq(panels.id, panelId)))[0];
  if (!panel) throw new Error("That panel no longer exists.");
  const position = (await db.select().from(positions).where(eq(positions.id, panel.positionId)))[0]!;
  if (!canManagePosition(user, position)) throw new Error("You can't manage this position.");
  return { panel, position };
}

function refresh(positionId: number) {
  revalidatePath(`/admin/positions/${positionId}/panels`);
  revalidatePath(`/admin/positions/${positionId}/schedule`);
  revalidatePath("/panel");
}

/* ------------------------------------------------------------------ */
/* E1: panel member directory                                          */
/* ------------------------------------------------------------------ */

export async function savePanelistAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const id = num(fd, "id");
    const name = str(fd, "name");
    const email = str(fd, "email").toLowerCase();
    if (name.length < 2) return fail("Enter the panel member's name.", { name: "Required" });
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.", { email: "Enter a valid email" });
    const clash = (await db.select().from(users).where(eq(users.email, email)))[0];
    if (clash && clash.id !== id) return fail("Someone else already uses that email.");
    const values = {
      name,
      email,
      phone: cleanPhone(str(fd, "phone")) ?? "",
      designation: str(fd, "designation"),
      organisation: str(fd, "organisation"),
      discipline: str(fd, "discipline"),
      external: bool(fd, "external"),
    };
    if (id) {
      const existing = (await db.select().from(users).where(and(eq(users.id, id), eq(users.role, "panel"))))[0];
      if (!existing) return fail("That panel member no longer exists.");
      await db.update(users).set({ ...values, accessToken: existing.accessToken ?? newToken() }).where(eq(users.id, id));
      await audit(user.id, "panelist_updated", "user", id, name);
      revalidatePath("/admin/panelists");
      return done(`${name} updated.`);
    }
    const row = (await db
      .insert(users)
      .values({ ...values, role: "panel", accessToken: newToken(), emailVerified: true })
      .returning()
      )[0];
    await audit(user.id, "panelist_added", "user", row.id, name);
    revalidatePath("/admin/panelists");
    return done(`${name} added to the directory.`);
  });
}

export async function regenerateLinkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const id = num(fd, "id");
    const target = (await db.select().from(users).where(eq(users.id, id)))[0];
    if (!target || !["panel", "reviewer"].includes(target.role)) return fail("Links are only for panel members and reviewers.");
    await db.update(users).set({ accessToken: newToken() }).where(eq(users.id, id));
    await audit(user.id, "secure_link_replaced", "user", id, target.name);
    revalidatePath("/admin/panelists");
    return done("New link created. The old one no longer works.");
  });
}

/* ------------------------------------------------------------------ */
/* E2, E3, E6: building a panel                                        */
/* ------------------------------------------------------------------ */

export async function createPanelAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const positionId = num(fd, "positionId");
    const position = (await db.select().from(positions).where(eq(positions.id, positionId)))[0];
    if (!position || !canManagePosition(user, position)) return fail("You can't manage this position.");
    const round = str(fd, "round") as PanelRound;
    if (!PANEL_ROUNDS.includes(round)) return fail("Choose a round.");
    if ((await db.select().from(panels).where(and(eq(panels.positionId, positionId), eq(panels.round, round))))[0]) {
      return fail(`There is already a ${ROUND_LABELS[round].toLowerCase()} panel for this position.`);
    }
    const panel = (await db
      .insert(panels)
      .values({ positionId, round, name: str(fd, "name") || `${ROUND_LABELS[round]} panel` })
      .returning()
      )[0];
    await audit(user.id, "panel_created", "panel", panel.id, `${position.code} ${round}`);
    await setStage(positionId, 6, user.id, "Interview panel formed");
    refresh(positionId);
    return done(`${ROUND_LABELS[round]} panel created. Add its members next.`);
  });
}

export async function addMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const { panel, position } = await panelFor(user, num(fd, "panelId"));
    const member = (await db.select().from(users).where(and(eq(users.id, num(fd, "userId")), eq(users.role, "panel"))))[0];
    if (!member) return fail("Choose someone from the panel directory.");
    if ((await db.select().from(panelMembers).where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.userId, member.id))))[0]) {
      return fail(`${member.name} is already on this panel.`);
    }
    const hasChair = !!(await db.select().from(panelMembers).where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.isChair, true))))[0];
    await db.insert(panelMembers).values({ panelId: panel.id, userId: member.id, isChair: bool(fd, "isChair") || !hasChair });
    if (bool(fd, "isChair") && hasChair) {
      await db.update(panelMembers).set({ isChair: false }).where(and(eq(panelMembers.panelId, panel.id), ne(panelMembers.userId, member.id)));
    }
    await audit(user.id, "panel_member_added", "panel", panel.id, member.name);
    refresh(position.id);
    return done(`${member.name} added.`);
  });
}

export async function setChairAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const m = (await db.select().from(panelMembers).where(eq(panelMembers.id, num(fd, "memberId"))))[0];
    if (!m) return fail("That member is no longer on the panel.");
    const { panel, position } = await panelFor(user, m.panelId);
    await db.update(panelMembers).set({ isChair: false }).where(eq(panelMembers.panelId, panel.id));
    await db.update(panelMembers).set({ isChair: true }).where(eq(panelMembers.id, m.id));
    await audit(user.id, "panel_chair_set", "panel", panel.id, String(m.userId));
    refresh(position.id);
    return done("Chair updated.");
  });
}

export async function removeMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const m = (await db.select().from(panelMembers).where(eq(panelMembers.id, num(fd, "memberId"))))[0];
    if (!m) return fail("That member is no longer on the panel.");
    const { panel, position } = await panelFor(user, m.panelId);
    if (m.inviteStatus !== "not_sent") return fail("This member has been invited. Use Replace instead, so the change is logged.");
    const slotIds = (await db.select({ id: panelSlots.id }).from(panelSlots).where(eq(panelSlots.panelId, panel.id))).map((s) => s.id);
    if (slotIds.length) await db.delete(panelAvailability).where(and(eq(panelAvailability.userId, m.userId), inArray(panelAvailability.slotId, slotIds)));
    await db.delete(panelMembers).where(eq(panelMembers.id, m.id));
    await audit(user.id, "panel_member_removed", "panel", panel.id, String(m.userId));
    refresh(position.id);
    return done("Member removed.");
  });
}

async function invite(panel: typeof panels.$inferSelect, position: typeof positions.$inferSelect, memberRowId: number) {
  const m = (await db
    .select({ member: panelMembers, user: users })
    .from(panelMembers)
    .innerJoin(users, eq(users.id, panelMembers.userId))
    .where(eq(panelMembers.id, memberRowId))
    )[0]!;
  const portal = panelLink(m.user, `/panel/panels/${panel.id}`);
  await sendTemplate(
    "panel_invite",
    { email: m.user.email, userId: m.user.id },
    { name: m.user.name, round: ROUND_LABELS[panel.round].toLowerCase(), position: position.title, link: portal },
    {
      positionId: position.id,
      attachments: [
        { name: "Terms of reference", url: appUrl(`/panel/panels/${panel.id}#tors`) },
        { name: "Evaluation rubric", url: appUrl(`/panel/panels/${panel.id}#rubric`) },
        { name: "Candidate files", url: appUrl(`/panel/panels/${panel.id}#candidates`) },
      ],
    },
  );
  await db.update(panelMembers).set({ inviteStatus: "pending", invitedAt: new Date().toISOString() }).where(eq(panelMembers.id, memberRowId));
}

/** E3: emails everyone not yet invited, with the ToRs, rubric and candidate files. */
export async function sendInvitesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const { panel, position } = await panelFor(user, num(fd, "panelId"));
    const pending = (await db
      .select()
      .from(panelMembers)
      .where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.inviteStatus, "not_sent")))
      );
    if (!pending.length) return fail("Everyone on this panel has already been invited.");
    for (const m of pending) await invite(panel, position, m.id);
    await audit(user.id, "panel_invites_sent", "panel", panel.id, `${pending.length} invitations`);
    refresh(position.id);
    return done(`${pending.length} invitation${pending.length === 1 ? "" : "s"} sent.`);
  });
}

/** E6: replaces a member who declined, keeping a log of who replaced whom and why. */
export async function replaceMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const old = (await db.select().from(panelMembers).where(eq(panelMembers.id, num(fd, "memberId"))))[0];
    if (!old) return fail("That member is no longer on the panel.");
    const { panel, position } = await panelFor(user, old.panelId);
    const reason = str(fd, "reason");
    if (!reason) return fail("Give a reason for the replacement.", { reason: "Required" });
    const replacement = (await db.select().from(users).where(and(eq(users.id, num(fd, "userId")), eq(users.role, "panel"))))[0];
    if (!replacement) return fail("Choose the replacement from the directory.");
    if ((await db.select().from(panelMembers).where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.userId, replacement.id))))[0]) {
      return fail(`${replacement.name} is already on this panel.`);
    }
    const row = (await db.insert(panelMembers).values({ panelId: panel.id, userId: replacement.id, isChair: old.isChair }).returning())[0];
    await db.update(panelMembers).set({ inviteStatus: "replaced", isChair: false, replacedById: row.id, replaceReason: reason }).where(eq(panelMembers.id, old.id));
    await invite(panel, position, row.id);
    await audit(user.id, "panel_member_replaced", "panel", panel.id, `${old.userId} replaced by ${replacement.name}: ${reason}`);
    refresh(position.id);
    return done(`${replacement.name} added and invited.`);
  });
}

/** ED approval of a panel: draft, pending approval, approved. */
export async function panelApprovalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const { panel, position } = await panelFor(user, num(fd, "panelId"));
    const intent = str(fd, "intent");
    const comment = str(fd, "comment");
    if (intent === "submit") {
      const count = (await db.select().from(panelMembers).where(and(eq(panelMembers.panelId, panel.id), ne(panelMembers.inviteStatus, "replaced")))).length;
      if (count < 2) return fail("A panel needs at least two members.");
      if (!(await approvalsRequired())) {
        await db.update(panels).set({ status: "approved" }).where(eq(panels.id, panel.id));
        await audit(user.id, "panel_confirmed", "panel", panel.id);
        refresh(position.id);
        return done("Panel confirmed.");
      }
      await db.update(panels).set({ status: "pending_approval" }).where(eq(panels.id, panel.id));
      await db.insert(approvals).values({ positionId: position.id, subject: "panel", action: "submitted", comment: comment || `${ROUND_LABELS[panel.round]} panel`, userId: user.id });
      await audit(user.id, "panel_submitted", "panel", panel.id);
      refresh(position.id);
      revalidatePath("/admin/approvals");
      return done("Panel sent to the ED for approval.");
    }
    if (!["ed", "super_admin"].includes(user.role)) return fail("Only the Executive Director can approve a panel.");
    if (panel.status !== "pending_approval") return fail("This panel isn't waiting for approval.");
    if (intent === "approve") {
      await db.update(panels).set({ status: "approved" }).where(eq(panels.id, panel.id));
      await db.insert(approvals).values({ positionId: position.id, subject: "panel", action: "ed_approved", comment: comment || `${ROUND_LABELS[panel.round]} panel approved.`, userId: user.id });
      await audit(user.id, "panel_approved", "panel", panel.id);
      refresh(position.id);
      revalidatePath("/admin/approvals");
      return done("Panel approved.");
    }
    if (intent === "return") {
      if (!comment) return fail("Say what needs to change.", { comment: "Required" });
      await db.update(panels).set({ status: "draft" }).where(eq(panels.id, panel.id));
      await db.insert(approvals).values({ positionId: position.id, subject: "panel", action: "returned", comment, userId: user.id });
      await audit(user.id, "panel_returned", "panel", panel.id, comment);
      refresh(position.id);
      revalidatePath("/admin/approvals");
      return done("Panel returned to HR.");
    }
    return fail("Unknown action.");
  });
}

/* ------------------------------------------------------------------ */
/* E4: availability poll slots                                         */
/* ------------------------------------------------------------------ */

export async function addSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const { panel, position } = await panelFor(user, num(fd, "panelId"));
    const startsAt = pktInputToIso(str(fd, "startsAt"));
    if (!startsAt) return fail("Choose a date and time.");
    if (new Date(startsAt).getTime() < Date.now()) return fail("Choose a time in the future.");
    const durationMin = Math.min(240, Math.max(15, num(fd, "durationMin", 45)));
    await db.insert(panelSlots).values({ panelId: panel.id, startsAt, durationMin });
    await audit(user.id, "slot_added", "panel", panel.id, startsAt);
    refresh(position.id);
    return done("Slot added to the availability poll.");
  });
}

export async function deleteSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const slot = (await db.select().from(panelSlots).where(eq(panelSlots.id, num(fd, "slotId"))))[0];
    if (!slot) return fail("That slot is already gone.");
    const { panel, position } = await panelFor(user, slot.panelId);
    if (panel.finalSlotId === slot.id) return fail("This is the panel's meeting time. Pick another time first, then remove this slot.");
    await db.delete(panelAvailability).where(eq(panelAvailability.slotId, slot.id));
    await db.delete(panelSlots).where(eq(panelSlots.id, slot.id));
    await audit(user.id, "slot_removed", "panel", panel.id, slot.startsAt);
    refresh(position.id);
    return done("Slot removed.");
  });
}

/** E4: emails accepted members the offered slots and asks them to mark the ones they can attend. */
export async function sendPollAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const { panel, position } = await panelFor(user, num(fd, "panelId"));
    if (panel.finalSlotId) return fail("The meeting time is already set. Pick another slot to change it.");
    const now = new Date().toISOString();
    if (!(await db.select().from(panelSlots).where(eq(panelSlots.panelId, panel.id))).some((x) => x.startsAt > now)) return fail("Add at least one future slot first.");
    const count = await sendAvailabilityPoll(panel, position);
    if (!count) return fail("No member has accepted yet. The poll goes to members once they accept.");
    await audit(user.id, "availability_poll_sent", "panel", panel.id, `${count} members`);
    refresh(position.id);
    return done(`Availability poll sent to ${count} member${count === 1 ? "" : "s"}.`);
  });
}

/** E4: HR picks the meeting time. Members get a calendar invitation and are asked to confirm. */
export async function setFinalSlotAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(MANAGERS);
    const slot = (
      await db
        .select()
        .from(panelSlots)
        .where(eq(panelSlots.id, num(fd, "slotId")))
    )[0];
    if (!slot) return fail("That slot no longer exists.");
    const { panel, position } = await panelFor(user, slot.panelId);
    if (panel.finalSlotId === slot.id) return fail("This is already the meeting time.");
    if (new Date(slot.startsAt).getTime() < Date.now()) return fail("That slot is in the past. Add a new one.");
    const finalSetAt = new Date().toISOString();
    await db.update(panels).set({ finalSlotId: slot.id, finalSetAt }).where(eq(panels.id, panel.id));
    for (const { m } of await activeMembers(panel.id)) {
      await db
        .update(panelMembers)
        .set({ timeStatus: "pending", timeRespondedAt: null, timeNote: "", reminders: m.reminders.filter((k) => k !== "confirm") })
        .where(eq(panelMembers.id, m.id));
    }
    const count = await sendMeetingTime({ ...panel, finalSlotId: slot.id, finalSetAt }, position, slot);
    await audit(user.id, "panel_time_set", "panel", panel.id, slot.startsAt);
    refresh(position.id);
    return done(
      count
        ? `Meeting time set. ${count} member${count === 1 ? "" : "s"} asked to confirm.`
        : "Meeting time set. Members are asked to confirm once they accept.",
    );
  });
}

/** E: one thread per panel. Each message is emailed to everyone else on it, with a link to reply. */
export async function postPanelMessageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser([...MANAGERS, "panel"]);
    const panelId = num(fd, "panelId");
    if (user.role === "panel") {
      const m = await myMembership(user, panelId);
      if (m.inviteStatus !== "accepted") return fail("Accept the invitation first.");
    }
    const { panel, position } = user.role === "panel" ? await panelOnly(panelId) : await panelFor(user, panelId);
    const body = str(fd, "body").replace(/\r\n/g, "\n").trim();
    if (!body) return fail("Write a message first.", { body: "Required" });
    if (body.length > 4000) return fail("Keep the message under 4,000 characters.", { body: "Too long" });
    await db.insert(panelMessages).values({ panelId: panel.id, userId: user.id, body });
    await notifyThread(panel, position, user, body);
    await audit(user.id, "panel_message_posted", "panel", panel.id, body.slice(0, 120));
    refresh(position.id);
    revalidatePath(`/panel/panels/${panel.id}`);
    return done("Message sent. Everyone on the panel has it by email too.");
  });
}

async function panelOnly(panelId: number) {
  const panel = (await db.select().from(panels).where(eq(panels.id, panelId)))[0];
  if (!panel) throw new Error("That panel no longer exists.");
  const position = (await db.select().from(positions).where(eq(positions.id, panel.positionId)))[0]!;
  return { panel, position };
}

/** Emails the message to the accepted members and the HR people on the thread, except the sender. */
async function notifyThread(panel: typeof panels.$inferSelect, position: typeof positions.$inferSelect, sender: SessionUser, body: string) {
  const vars = { sender: sender.name, round: roundName(panel), position: position.title, message: body };
  for (const { u } of (await activeMembers(panel.id)).filter((r) => r.m.inviteStatus === "accepted" && r.u.id !== sender.id)) {
    await sendTemplate(
      "panel_message",
      { email: u.email, userId: u.id },
      { ...vars, name: u.name, link: memberPanelLink(u, panel.id, "messages") },
      { positionId: position.id },
    );
  }
  // HR: whoever runs the position, plus any staff who have written on this thread.
  const posters = (await db.select({ userId: panelMessages.userId }).from(panelMessages).where(eq(panelMessages.panelId, panel.id))).map((p) => p.userId);
  const staffIds = [...new Set([position.createdBy, position.hiringLeadId, ...posters].filter((id): id is number => !!id && id !== sender.id))];
  const staff = staffIds.length
    ? (
        await db
          .select()
          .from(users)
          .where(and(inArray(users.id, staffIds), eq(users.active, true)))
      ).filter((u) => STAFF_ROLES.includes(u.role))
    : [];
  for (const u of staff) {
    await sendTemplate(
      "panel_message",
      { email: u.email, userId: u.id },
      { ...vars, name: u.name, link: staffPanelLink(position.id, panel.id, "messages") },
      { positionId: position.id },
    );
  }
}

/* ------------------------------------------------------------------ */
/* Panel member side                                                   */
/* ------------------------------------------------------------------ */

async function myMembership(user: SessionUser, panelId: number) {
  const m = (await db
    .select()
    .from(panelMembers)
    .where(and(eq(panelMembers.panelId, panelId), eq(panelMembers.userId, user.id), ne(panelMembers.inviteStatus, "replaced")))
    .orderBy(desc(panelMembers.id))
    )[0];
  if (!m) throw new Error("You aren't on this panel.");
  return m;
}

/** E4: accept or decline the invitation. */
export async function respondInviteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["panel"]);
    const m = await myMembership(user, num(fd, "panelId"));
    const response = str(fd, "response");
    const reason = str(fd, "reason");
    if (response !== "accept" && response !== "decline") return fail("Choose accept or decline.");
    if (response === "decline" && !reason) return fail("Tell HR briefly why, so they can find a replacement.", { reason: "Required" });
    await db.update(panelMembers)
      .set({ inviteStatus: response === "accept" ? "accepted" : "declined", respondedAt: new Date().toISOString(), declineReason: response === "decline" ? reason : "" })
      .where(eq(panelMembers.id, m.id))
      ;
    await audit(user.id, response === "accept" ? "panel_invite_accepted" : "panel_invite_declined", "panel", m.panelId, reason);
    const panel = (await db.select().from(panels).where(eq(panels.id, m.panelId)))[0]!;
    refresh(panel.positionId);
    revalidatePath(`/panel/panels/${m.panelId}`);
    return done(response === "accept" ? "Thank you. Now mark the slots you can attend." : "Thank you for letting us know.");
  });
}

/** E4: the built-in availability poll. Ticked slots are available, the rest are not. */
export async function saveAvailabilityAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["panel"]);
    const panelId = num(fd, "panelId");
    const m = await myMembership(user, panelId);
    if (m.inviteStatus !== "accepted") return fail("Accept the invitation first.");
    if ((await db.select().from(panels).where(eq(panels.id, panelId)))[0]?.finalSlotId) return fail("HR has already set the meeting time, so the poll is closed.");
    const slots = (await db.select().from(panelSlots).where(eq(panelSlots.panelId, panelId)));
    const ticked = new Set(fd.getAll("slotIds").map(Number));
    for (const s of slots) {
      const available = ticked.has(s.id);
      const existing = (await db.select().from(panelAvailability).where(and(eq(panelAvailability.slotId, s.id), eq(panelAvailability.userId, user.id))))[0];
      if (existing) await db.update(panelAvailability).set({ available }).where(eq(panelAvailability.id, existing.id));
      else await db.insert(panelAvailability).values({ slotId: s.id, userId: user.id, available });
    }
    await audit(user.id, "availability_saved", "panel", panelId, `${ticked.size} of ${slots.length} slots`);
    const panel = (await db.select().from(panels).where(eq(panels.id, panelId)))[0]!;
    refresh(panel.positionId);
    revalidatePath(`/panel/panels/${panelId}`);
    return done("Availability saved.");
  });
}

/** E5: conflict-of-interest declaration for one candidate. */
export async function declareConflictAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["panel"]);
    const panelId = num(fd, "panelId");
    const m = await myMembership(user, panelId);
    if (m.inviteStatus !== "accepted") return fail("Accept the invitation first.");
    const applicationId = num(fd, "applicationId");
    const value = str(fd, "conflict");
    if (value !== "yes" && value !== "no") return fail("Choose whether you have a conflict.");
    const note = str(fd, "note");
    if (value === "yes" && !note) return fail("Describe the conflict briefly.", { note: "Required" });
    const existing = (await db.select().from(conflicts).where(and(eq(conflicts.panelId, panelId), eq(conflicts.userId, user.id), eq(conflicts.applicationId, applicationId))))[0];
    if (existing) await db.update(conflicts).set({ hasConflict: value === "yes", note }).where(eq(conflicts.id, existing.id));
    else await db.insert(conflicts).values({ panelId, userId: user.id, applicationId, hasConflict: value === "yes", note });
    await audit(user.id, value === "yes" ? "conflict_declared" : "no_conflict_declared", "application", applicationId, note);
    const panel = (await db.select().from(panels).where(eq(panels.id, panelId)))[0]!;
    refresh(panel.positionId);
    revalidatePath(`/panel/panels/${panelId}`);
    return done(value === "yes" ? "Conflict recorded. You won't see or score this candidate." : "Declaration saved.");
  });
}

/** E4: the member confirms the meeting time HR picked, or says they can't make it. */
export async function respondTimeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["panel"]);
    const panelId = num(fd, "panelId");
    const m = await myMembership(user, panelId);
    if (m.inviteStatus !== "accepted") return fail("Accept the invitation first.");
    const { panel, position } = await panelOnly(panelId);
    if (!panel.finalSlotId) return fail("HR hasn't set the meeting time yet.");
    const response = str(fd, "response");
    const note = str(fd, "note").slice(0, 500);
    if (response !== "confirm" && response !== "decline") return fail("Choose whether you can attend.");
    if (response === "decline" && !note) return fail("Tell HR briefly why, or suggest another time.", { note: "Required" });
    await db
      .update(panelMembers)
      .set({ timeStatus: response === "confirm" ? "confirmed" : "declined", timeRespondedAt: new Date().toISOString(), timeNote: note })
      .where(eq(panelMembers.id, m.id));
    await audit(user.id, response === "confirm" ? "panel_time_confirmed" : "panel_time_declined", "panel", panelId, note);
    // A "can't make it" goes on the panel thread, so HR and the others see it and can agree another time.
    if (response === "decline") {
      const body = `I can't make the meeting time. ${note}`;
      await db.insert(panelMessages).values({ panelId, userId: user.id, body });
      await notifyThread(panel, position, user, body);
    }
    refresh(position.id);
    revalidatePath(`/panel/panels/${panelId}`);
    return done(response === "confirm" ? "Thank you. The time is confirmed." : "Thank you. HR has your note and will be in touch.");
  });
}
