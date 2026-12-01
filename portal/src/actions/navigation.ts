"use server";

import { and, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications, positions, users } from "@/lib/db/schema";
import { assertUser, getUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { STAFF_ROLES } from "@/lib/constants";

export type SearchHit = { href: string; label: string; detail: string; kind: "position" | "application" };

/** Records found as you type in the search popup: positions and candidates for staff, own applications for candidates. */
export async function searchRecordsAction(query: string): Promise<SearchHit[]> {
  const user = await getUser();
  const q = query.trim();
  if (!user || q.length < 2) return [];
  const like = `%${q}%`;

  if (STAFF_ROLES.includes(user.role)) {
    const scope = await visiblePositionIds(user);
    const inScope = scope === null ? undefined : inArray(positions.id, scope.length ? scope : [-1]);
    const ps = await db
      .select({ id: positions.id, code: positions.code, title: positions.title, department: positions.department })
      .from(positions)
      .where(and(inScope, or(ilike(positions.title, like), ilike(positions.code, like), ilike(positions.department, like))))
      .orderBy(desc(positions.updatedAt))
      .limit(6);
    const apps = await db
      .select({ id: applications.id, appNo: applications.appNo, name: users.name, title: positions.title })
      .from(applications)
      .innerJoin(users, eq(users.id, applications.candidateId))
      .innerJoin(positions, eq(positions.id, applications.positionId))
      .where(and(inScope, ne(applications.status, "draft"), or(ilike(users.name, like), ilike(applications.appNo, like))))
      .orderBy(desc(applications.updatedAt))
      .limit(6);
    return [
      ...ps.map((p) => ({ href: `/admin/positions/${p.id}`, label: p.title, detail: `${p.code} · ${p.department}`, kind: "position" as const })),
      ...apps.map((a) => ({ href: `/admin/applications/${a.id}`, label: a.name, detail: `${a.appNo ?? ""} · ${a.title}`, kind: "application" as const })),
    ];
  }

  if (user.role === "candidate") {
    const mine = await db
      .select({ id: applications.id, appNo: applications.appNo, title: positions.title })
      .from(applications)
      .innerJoin(positions, eq(positions.id, applications.positionId))
      .where(and(eq(applications.candidateId, user.id), or(ilike(positions.title, like), ilike(applications.appNo, like))))
      .limit(6);
    return mine.map((a) => ({ href: `/me/applications/${a.id}`, label: a.title, detail: a.appNo ?? "Draft", kind: "application" as const }));
  }
  return [];
}

/** Marks every notification as read. */
export async function markNotificationsSeenAction() {
  const user = await assertUser();
  await db.update(users).set({ notificationsSeenAt: new Date().toISOString() }).where(eq(users.id, user.id));
}
