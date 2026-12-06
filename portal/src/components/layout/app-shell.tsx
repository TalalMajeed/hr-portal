import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { desc, eq, sql } from "drizzle-orm";
import { LogOut } from "lucide-react";
import { db } from "@/lib/db";
import { emails } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth";
import { ROLE_HOME, ROLE_LABELS, STAFF_ROLES } from "@/lib/constants";
import { formatDateTime, initials, relativeDays } from "@/lib/format";
import { signOutAction } from "@/actions/auth";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";
import { SearchPalette } from "./search-palette";
import { Notifications, type NotificationItem } from "./notifications";
import { SIDEBAR_COOKIE, searchablePages, sectionsFor } from "./nav-items";
import { Avatar } from "./avatar";
import { loadProfileProgress, profilePhotoId } from "@/lib/candidate";

function capitalise(text: string) {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/** Where a notification about an application or position should open, for this user's role. */
function notificationHref(user: SessionUser, e: { applicationId: number | null; positionId: number | null }) {
  if (user.role === "candidate") return e.applicationId ? `/me/applications/${e.applicationId}` : "/me";
  if (STAFF_ROLES.includes(user.role)) {
    if (e.applicationId) return `/admin/applications/${e.applicationId}`;
    if (e.positionId) return `/admin/positions/${e.positionId}`;
  }
  return ROLE_HOME[user.role];
}

/** The signed-in layout: collapsible sidebar, a title bar with search and notifications, and the page. */
export async function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const jar = await cookies();
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === "1";
  // A candidate whose profile isn't complete sees only the dashboard (their steps) and the profile.
  const candidate = user.role === "candidate";
  const locked = candidate && !(await loadProfileProgress(user)).complete;
  const photoId = candidate ? await profilePhotoId(user.id) : null;
  const sections = locked ? sectionsFor(user.role).filter((s) => s.key === "me" || s.key === "profile") : sectionsFor(user.role);
  const searchPages = locked ? searchablePages(user.role).filter((p) => ["/me", "/me/profile", "/account"].includes(p.href)) : searchablePages(user.role);
  const home = ROLE_HOME[user.role];

  const latest = await db.select().from(emails).where(eq(emails.toUserId, user.id)).orderBy(desc(emails.id)).limit(15);
  const seenAt = user.notificationsSeenAt ?? "";
  const unread = (
    await db
      .select({ n: sql<number>`count(*)::int` })
      .from(emails)
      .where(sql`${emails.toUserId} = ${user.id} and ${emails.createdAt} > ${seenAt}`)
  )[0]?.n ?? 0;
  const items: NotificationItem[] = latest.map((e) => ({
    id: e.id,
    subject: e.subject,
    when: capitalise(`${relativeDays(e.createdAt)} · ${formatDateTime(e.createdAt)}`),
    // A link only when the message is about one record; the home page is not worth a button.
    href: notificationHref(user, e) === home ? "" : notificationHref(user, e),
    unread: e.createdAt > seenAt,
    body: e.body,
  }));
  // Only HR and the super admin have a page that lists every email; everyone else reads messages in the bell.
  const allHref = ["super_admin", "hr"].includes(user.role) ? "/admin/emails" : undefined;

  const mobileItems = [...sections.map((s) => ({ href: s.href, label: s.label, icon: s.icon, exact: s.exact, match: s.match })), { href: "/account", label: "My account", icon: "user" }];
  const userInfo = { name: user.name, roleLabel: ROLE_LABELS[user.role], initials: initials(user.name), photoUrl: photoId ? `/api/avatar?v=${photoId}` : undefined };

  return (
    <div className="flex min-h-dvh">
      <Sidebar sections={sections} homeHref={home} user={userInfo} initialCollapsed={collapsed} signOut={signOutAction} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-50 border-b border-line bg-white/90 backdrop-blur no-print">
          <div className="relative flex h-14 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-1 lg:hidden">
              <MobileNav
                items={mobileItems}
                footer={
                  <div className="flex items-center justify-between gap-3">
                    <a href="/account" className="flex min-w-0 items-center gap-2.5 no-underline">
                      <Avatar initials={userInfo.initials} photoUrl={userInfo.photoUrl} />
                      <span className="min-w-0">
                        <span className="block truncate text-base font-medium text-ink">{user.name}</span>
                        <span className="block truncate text-sm text-muted">{userInfo.roleLabel}</span>
                      </span>
                    </a>
                    <form action={signOutAction}>
                      <button type="submit" className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink" aria-label="Sign out">
                        <LogOut className="size-4" />
                      </button>
                    </form>
                  </div>
                }
              />
              <Logo href={home} className="h-7 w-auto" />
            </div>
            <div className="flex flex-1 justify-end sm:justify-start">
              <SearchPalette pages={searchPages} />
            </div>
            <Notifications items={items} unread={unread} allHref={allHref} />
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1 bg-off">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
