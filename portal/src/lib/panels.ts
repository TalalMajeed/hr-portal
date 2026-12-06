import "server-only";
import { and, asc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { panelAvailability, panelMembers, panels, panelSlots, positions, users } from "@/lib/db/schema";
import { appUrl, FROM_ADDRESS, sendTemplate } from "@/lib/email";
import { buildIcs } from "@/lib/ics";
import { formatDateTime } from "@/lib/format";
import { panelLink } from "@/lib/scheduling";
import { ROUND_LABELS } from "@/lib/constants";

const HOUR = 3_600_000;
/** Members who haven't answered the poll are reminded this long after it went out. */
const POLL_REMINDER_AFTER = 48 * HOUR;
/** Members who haven't confirmed the meeting time are reminded this long after HR picked it. */
const CONFIRM_REMINDER_AFTER = 24 * HOUR;

type Panel = typeof panels.$inferSelect;
type Position = typeof positions.$inferSelect;
type Slot = typeof panelSlots.$inferSelect;
type Member = {
  m: typeof panelMembers.$inferSelect;
  u: typeof users.$inferSelect;
};

/** The panel's page for a member; external members go through their secure link. */
export function memberPanelLink(u: Member["u"], panelId: number, anchor = "") {
  return panelLink(u, `/panel/panels/${panelId}${anchor ? `#${anchor}` : ""}`);
}

/** The panel on HR's side, optionally at one part of its card such as "messages". */
export function staffPanelLink(positionId: number, panelId: number, anchor = "") {
  return appUrl(`/admin/positions/${positionId}/panels#panel-${panelId}${anchor ? `-${anchor}` : ""}`);
}

export function roundName(panel: Pick<Panel, "round">) {
  return ROUND_LABELS[panel.round].toLowerCase();
}

/** Members still on the panel (not replaced), with their accounts. */
export async function activeMembers(panelId: number): Promise<Member[]> {
  return await db
    .select({ m: panelMembers, u: users })
    .from(panelMembers)
    .innerJoin(users, eq(users.id, panelMembers.userId))
    .where(and(eq(panelMembers.panelId, panelId), ne(panelMembers.inviteStatus, "replaced")))
    .orderBy(asc(panelMembers.id));
}

export function slotText(s: Pick<Slot, "startsAt" | "durationMin">) {
  return `${formatDateTime(s.startsAt)} PKT, ${s.durationMin} minutes`;
}

/**
 * The calendar invitation for the panel's meeting. One UID per panel, so a new time replaces
 * the old one on people's calendars; the sequence grows each time HR picks a time.
 */
export function panelIcs(panel: Panel, position: Position, slot: Slot, attendees: Member[], cancelled = false) {
  const setAt = panel.finalSetAt ?? new Date().toISOString();
  return buildIcs({
    uid: `du-panel-${panel.id}@careers.du.edu.pk`,
    sequence: Math.max(0, Math.floor((new Date(setAt).getTime() - new Date(panel.createdAt).getTime()) / 1000)),
    startsAt: slot.startsAt,
    durationMin: slot.durationMin,
    summary: `${ROUND_LABELS[panel.round]} panel: ${position.title}`,
    description: `The ${roundName(panel)} panel for ${position.title} (${position.code}). Terms of reference, rubric and candidate files: ${appUrl(`/panel/panels/${panel.id}`)}`,
    location: "Daanish University",
    url: appUrl(`/panel/panels/${panel.id}`),
    organizer: { name: "DU Human Resources", email: FROM_ADDRESS },
    attendees: attendees.map(({ u }) => ({ name: u.name, email: u.email })),
    cancelled,
  });
}

/** E4: asks every accepted member to mark the slots they can attend. Returns how many were asked. */
export async function sendAvailabilityPoll(panel: Panel, position: Position) {
  const now = new Date().toISOString();
  const slots = (await db.select().from(panelSlots).where(eq(panelSlots.panelId, panel.id)).orderBy(asc(panelSlots.startsAt))).filter((s) => s.startsAt > now);
  const members = (await activeMembers(panel.id)).filter((r) => r.m.inviteStatus === "accepted");
  if (!slots.length) return 0;
  for (const { m, u } of members) {
    await sendTemplate(
      "panel_poll",
      { email: u.email, userId: u.id },
      {
        name: u.name,
        round: roundName(panel),
        position: position.title,
        slots: slots.map(slotText).join("\n"),
        link: memberPanelLink(u, panel.id, "availability"),
      },
      { positionId: position.id },
    );
    await db
      .update(panelMembers)
      .set({ reminders: m.reminders.filter((k) => k !== "poll") })
      .where(eq(panelMembers.id, m.id));
  }
  await db.update(panels).set({ pollSentAt: new Date().toISOString() }).where(eq(panels.id, panel.id));
  return members.length;
}

/** E4: tells accepted members the meeting time, with a calendar invitation, and asks them to confirm. */
export async function sendMeetingTime(panel: Panel, position: Position, slot: Slot) {
  const members = (await activeMembers(panel.id)).filter((r) => r.m.inviteStatus === "accepted");
  const content = panelIcs(panel, position, slot, members);
  for (const { u } of members) {
    await sendTemplate(
      "panel_time_set",
      { email: u.email, userId: u.id },
      {
        name: u.name,
        round: roundName(panel),
        position: position.title,
        when: `${formatDateTime(slot.startsAt)} PKT`,
        duration: `${slot.durationMin} minutes`,
        link: memberPanelLink(u, panel.id, "meeting-time"),
      },
      {
        positionId: position.id,
        calendar: {
          filename: `du-panel-${panel.id}.ics`,
          content,
          method: "REQUEST",
        },
      },
    );
  }
  return members.length;
}

/**
 * E4 reminders, run with the session reminders: one nudge to members who haven't answered the
 * availability poll after two days, and one to members who haven't confirmed the meeting time
 * after a day. Each goes once per poll or time (the key is cleared when HR sends a new one).
 */
export async function runPanelReminders(now = new Date()) {
  const open = await db
    .select({ panel: panels, position: positions })
    .from(panels)
    .innerJoin(positions, eq(positions.id, panels.positionId))
    .where(isNotNull(panels.pollSentAt));
  let sent = 0;
  for (const { panel, position } of open) {
    const finalSlot = panel.finalSlotId ? (await db.select().from(panelSlots).where(eq(panelSlots.id, panel.finalSlotId)))[0] : undefined;
    if (finalSlot && new Date(finalSlot.startsAt).getTime() < now.getTime()) continue;
    const members = (await activeMembers(panel.id)).filter((r) => r.m.inviteStatus === "accepted");
    let task: {
      key: string;
      text: string;
      anchor: string;
      due: (r: Member) => boolean;
    } | null = null;
    if (finalSlot && panel.finalSetAt && now.getTime() - new Date(panel.finalSetAt).getTime() >= CONFIRM_REMINDER_AFTER) {
      task = {
        key: "confirm",
        text: "confirm the meeting time",
        anchor: "meeting-time",
        due: (r) => r.m.timeStatus === "pending",
      };
    } else if (!finalSlot && now.getTime() - new Date(panel.pollSentAt!).getTime() >= POLL_REMINDER_AFTER) {
      const slotIds = (await db.select({ id: panelSlots.id }).from(panelSlots).where(eq(panelSlots.panelId, panel.id))).map((s) => s.id);
      if (!slotIds.length) continue;
      const answered = new Set(
        (await db.select({ userId: panelAvailability.userId }).from(panelAvailability).where(inArray(panelAvailability.slotId, slotIds))).map((a) => a.userId),
      );
      task = {
        key: "poll",
        text: "mark the times you can attend",
        anchor: "availability",
        due: (r) => !answered.has(r.u.id),
      };
    }
    if (!task) continue;
    for (const r of members) {
      if (r.m.reminders.includes(task.key) || !task.due(r)) continue;
      await sendTemplate(
        "panel_reminder",
        { email: r.u.email, userId: r.u.id },
        {
          name: r.u.name,
          round: roundName(panel),
          position: position.title,
          task: task.text,
          link: memberPanelLink(r.u, panel.id, task.anchor),
        },
        { positionId: position.id },
      );
      await db
        .update(panelMembers)
        .set({ reminders: [...r.m.reminders, task.key] })
        .where(eq(panelMembers.id, r.m.id));
      sent += 1;
    }
  }
  return sent;
}
