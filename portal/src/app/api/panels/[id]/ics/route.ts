import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { panelMembers, panels, panelSlots, positions } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { canManagePosition } from "@/lib/access";
import { activeMembers, panelIcs } from "@/lib/panels";
import { STAFF_ROLES } from "@/lib/constants";

/** E4: the calendar invitation for the panel's meeting time, for its members and HR. */
export async function GET(_: Request, ctx: RouteContext<"/api/panels/[id]/ics">) {
  const user = await getUser();
  if (!user) return new Response("Sign in to download this invitation.", { status: 401 });
  const panel = (await db.select().from(panels).where(eq(panels.id, Number((await ctx.params).id))))[0];
  if (!panel) return new Response("Panel not found.", { status: 404 });
  const position = (await db.select().from(positions).where(eq(positions.id, panel.positionId)))[0]!;
  const allowed = STAFF_ROLES.includes(user.role)
    ? canManagePosition(user, position)
    : user.role === "panel" &&
      !!(await db
        .select()
        .from(panelMembers)
        .where(and(eq(panelMembers.panelId, panel.id), eq(panelMembers.userId, user.id), eq(panelMembers.inviteStatus, "accepted"))))[0];
  if (!allowed) return new Response("You don't have access to this panel.", { status: 403 });
  const slot = panel.finalSlotId ? (await db.select().from(panelSlots).where(eq(panelSlots.id, panel.finalSlotId)))[0] : undefined;
  if (!slot) return new Response("HR hasn't set the meeting time yet.", { status: 409 });
  const members = (await activeMembers(panel.id)).filter((r) => r.m.inviteStatus === "accepted");
  return new Response(panelIcs(panel, position, slot, members), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8; method=REQUEST",
      "Content-Disposition": `attachment; filename="du-panel-${panel.id}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
