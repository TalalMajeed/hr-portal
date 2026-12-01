import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, gte, lte, notInArray } from "drizzle-orm";
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  FilePen,
  FileText,
  Gavel,
  History,
  Inbox,
  ListChecks,
  Mail,
  Megaphone,
  Plus,
  Repeat,
  Send,
  Workflow,
} from "lucide-react";
import { db } from "@/lib/db";
import { adverts, applications, auditLog, boards, consensus, evaluations, events, offers, panelMembers, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { closeExpiredAdverts } from "@/lib/adverts";
import { pendingApprovals, type PendingItem } from "@/lib/approvals";
import { ROLE_LABELS, ROUND_LABELS, STAFF_ROLES, STAGES } from "@/lib/constants";
import { formatDateTime, formatTime, relativeDays } from "@/lib/format";
import { approvalStepAction } from "@/actions/positions";
import { advertStatusAction } from "@/actions/adverts";
import { shortlistApprovalAction } from "@/actions/shortlisting";
import { sendEvaluationRemindersAction } from "@/actions/evaluations";
import { Stat, StatGrid } from "@/components/ui/stat";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EventStatusBadge } from "@/components/ui/status-badge";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { TodoItem, TodoList } from "@/components/dashboard/role-todo";
import { DashTabs } from "@/components/dashboard/dash-tabs";
import { MonthCalendar, monthGrid, type CalendarEvent } from "@/components/dashboard/month-calendar";
import { cn } from "@/components/ui/cn";

export const metadata: Metadata = { title: "Dashboard" };

function MiniStages({ stage }: { stage: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`Stage ${stage} of 10`}>
      {STAGES.map((s) => (
        <span key={s.n} className={cn("h-1 w-3 rounded-full sm:w-4", s.n < stage ? "bg-teal" : s.n === stage ? "bg-teal-dark" : "bg-hairline")} />
      ))}
    </span>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A day in Pakistan time as YYYY-MM-DD. */
const pktDay = (d: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));

/** Audit entries that are not worth listing as "done": looking at things and signing in. */
const QUIET_ACTIONS = ["sign_in", "sign_in_failed", "viewed", "file_viewed", "board_pack_viewed", "exported", "advert_exported", "board_pack_exported", "two_factor_sent", "two_factor_failed", "email_sent"];

const TABS = ["todo", "calendar", "positions"] as const;

/** Inline approve button for an approval, using the action that already exists for it. */
function ApproveInline({ item, role }: { item: PendingItem; role: string }) {
  if (item.kind === "position") {
    return (
      <ActionForm action={approvalStepAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="id" value={item.positionId} />
        <SubmitButton name="step" value={["ed", "super_admin"].includes(role) && item.waitingOn === "ED" ? "ed_approve" : "hr_approve"} size="sm" pendingText="Approving…">
          <CircleCheck aria-hidden /> {item.waitingOn === "ED" ? "Approve" : "Reviewed, send to ED"}
        </SubmitButton>
        <ButtonLink href={item.href} size="sm" variant="secondary">
          Review or return
        </ButtonLink>
      </ActionForm>
    );
  }
  if (item.kind === "advert") {
    return (
      <ActionForm action={advertStatusAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="id" value={item.positionId} />
        <SubmitButton name="step" value="approve" size="sm" pendingText="Publishing…">
          <CircleCheck aria-hidden /> Approve and publish
        </SubmitButton>
        <ButtonLink href={item.href} size="sm" variant="secondary">
          Read the ad
        </ButtonLink>
      </ActionForm>
    );
  }
  if (item.kind === "shortlist") {
    return (
      <ActionForm action={shortlistApprovalAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="positionId" value={item.positionId} />
        <SubmitButton name="intent" value="approve" size="sm" pendingText="Approving…">
          <CircleCheck aria-hidden /> Approve shortlist
        </SubmitButton>
        <ButtonLink href={item.href} size="sm" variant="secondary">
          See the shortlist
        </ButtonLink>
      </ActionForm>
    );
  }
  return (
    <ButtonLink href={item.href} size="sm">
      Review panel
    </ButtonLink>
  );
}

/** Staff home in three tabs: what to do (and what was done), the calendar, and where each position is. */
export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser(STAFF_ROLES);
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab) ?? "todo";
  await closeExpiredAdverts();
  const scope = await visiblePositionIds(user);
  const inScope = (id: number) => !scope || scope.includes(id);
  const isHr = ["hr", "super_admin"].includes(user.role);
  const isEd = ["ed", "super_admin"].includes(user.role);

  const ps = (await db.select().from(positions).orderBy(asc(positions.stage))).filter((p) => inScope(p.id));
  const active = ps.filter((p) => p.status === "active");
  const apps = (await db.select().from(applications)).filter((a) => inScope(a.positionId) && a.status !== "draft");
  const appsByPos = new Map<number, number>();
  for (const a of apps) appsByPos.set(a.positionId, (appsByPos.get(a.positionId) ?? 0) + 1);
  const now = new Date();
  const recent = apps.filter((a) => a.submittedAt && now.getTime() - new Date(a.submittedAt).getTime() < 7 * 86_400_000).length;

  const weekEnd = new Date(now.getTime() + 7 * 86_400_000);
  const upcoming = (
    await db
      .select({ e: events, name: users.name, title: positions.title })
      .from(events)
      .innerJoin(applications, eq(applications.id, events.applicationId))
      .innerJoin(users, eq(users.id, applications.candidateId))
      .innerJoin(positions, eq(positions.id, events.positionId))
      .where(and(gte(events.startsAt, now.toISOString()), lte(events.startsAt, weekEnd.toISOString())))
      .orderBy(asc(events.startsAt))
  ).filter((r) => inScope(r.e.positionId) && !["cancelled", "declined"].includes(r.e.status));

  // Evaluations owed: accepted panel members of past sessions without a submitted form.
  const pastEvents = (await db.select().from(events).where(lte(events.startsAt, now.toISOString()))).filter(
    (e) => inScope(e.positionId) && e.panelId && !["cancelled", "declined"].includes(e.status),
  );
  const evals = await db.select().from(evaluations);
  const members = await db.select().from(panelMembers).where(eq(panelMembers.inviteStatus, "accepted"));
  const owedByPos = new Map<number, number>();
  for (const e of pastEvents) {
    for (const m of members.filter((x) => x.panelId === e.panelId)) {
      if (!evals.some((v) => v.eventId === e.id && v.panelistId === m.userId && v.status === "submitted")) {
        owedByPos.set(e.positionId, (owedByPos.get(e.positionId) ?? 0) + 1);
      }
    }
  }

  const approvals = (await pendingApprovals()).filter((a) => inScope(a.positionId));
  const mine = approvals.filter((a) => (a.waitingOn === "ED" ? isEd : isHr));
  const boardRows = await db.select().from(boards);
  const consensusRows = await db.select().from(consensus);
  const advertRows = await db.select().from(adverts);
  const offerRows = await db.select().from(offers);
  const reschedules = upcoming.filter((r) => r.e.status === "reschedule_requested");
  const byId = new Map(ps.map((p) => [p.id, p]));

  /* ---- Build the to-do list for this role ---------------------------- */
  type Todo = { key: string; tone: "teal" | "warning" | "sand" | "success" | "neutral" | "danger"; icon: React.ReactNode; title: string; meta: string; action: React.ReactNode };
  const todos: Todo[] = [];

  for (const a of mine) {
    todos.push({
      key: `ap-${a.kind}-${a.positionId}-${a.detail}`,
      tone: "warning",
      icon: <ClipboardCheck />,
      title: `${a.detail}: ${a.title}`,
      meta: `${a.code} · waiting for you since ${formatDateTime(a.since)} (${relativeDays(a.since)})`,
      action: <ApproveInline item={a} role={user.role} />,
    });
  }

  const unscreened = new Map<number, number>();
  for (const a of apps) if (a.listStatus === "pending" && ["applied", "under_review"].includes(a.status)) unscreened.set(a.positionId, (unscreened.get(a.positionId) ?? 0) + 1);
  if (isHr || user.role === "hiring_lead") {
    for (const [pid, n] of unscreened) {
      const p = byId.get(pid);
      if (!p) continue;
      todos.push({
        key: `screen-${pid}`,
        tone: "teal",
        icon: <Inbox />,
        title: `Screen ${plural(n, "new application")} for ${p.title}`,
        meta: `${p.code} · not yet on a list`,
        action: (
          <ButtonLink href={`/admin/positions/${pid}/applications?list=pending`} size="sm">
            Screen now <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
  }

  if (isHr) {
    for (const r of reschedules) {
      todos.push({
        key: `rs-${r.e.id}`,
        tone: "warning",
        icon: <Repeat />,
        title: `${r.name} asked for another time`,
        meta: `${ROUND_LABELS[r.e.round]} · ${r.title}${r.e.candidateNote ? ` · "${r.e.candidateNote}"` : ""}`,
        action: (
          <ButtonLink href={`/admin/positions/${r.e.positionId}/schedule`} size="sm">
            Reschedule <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
    for (const p of active.filter((x) => x.approvalStatus === "approved" && !advertRows.some((a) => a.positionId === x.id))) {
      todos.push({
        key: `ad-${p.id}`,
        tone: "teal",
        icon: <Megaphone />,
        title: `Write the ad for ${p.title}`,
        meta: `${p.code} · approved, not advertised yet`,
        action: (
          <ButtonLink href={`/admin/positions/${p.id}/advert`} size="sm">
            Create ad <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
    for (const p of active.filter((x) => x.stage === 9 && consensusRows.some((c) => c.positionId === x.id && c.signedOffAt) && !boardRows.find((b) => b.positionId === x.id)?.packGeneratedAt)) {
      todos.push({
        key: `pack-${p.id}`,
        tone: "teal",
        icon: <FileText />,
        title: `Prepare the Selection Board pack for ${p.title}`,
        meta: `${p.code} · the panel has signed off its ranking`,
        action: (
          <ButtonLink href={`/admin/positions/${p.id}/board`} size="sm">
            Open board <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
    for (const o of offerRows.filter((x) => x.status === "sent" && inScope(x.positionId))) {
      const p = byId.get(o.positionId);
      todos.push({
        key: `offer-${o.id}`,
        tone: "sand",
        icon: <Mail />,
        title: `Offer awaiting a reply${p ? ` for ${p.title}` : ""}`,
        meta: `Sent ${formatDateTime(o.sentAt)} (${relativeDays(o.sentAt)})`,
        action: (
          <ButtonLink href={`/admin/positions/${o.positionId}/board`} size="sm" variant="secondary">
            Follow up
          </ButtonLink>
        ),
      });
    }
  }

  if (isHr || user.role === "hiring_lead") {
    for (const [pid, n] of owedByPos) {
      const p = byId.get(pid);
      if (!p) continue;
      todos.push({
        key: `ev-${pid}`,
        tone: "warning",
        icon: <Send />,
        title: `${plural(n, "evaluation")} still to come for ${p.title}`,
        meta: `${p.code} · panel members haven't submitted yet`,
        action: (
          <ActionForm action={sendEvaluationRemindersAction} className="flex flex-wrap gap-2">
            <input type="hidden" name="positionId" value={pid} />
            <SubmitButton size="sm" pendingText="Sending…">
              <Send aria-hidden /> Send reminders
            </SubmitButton>
            <ButtonLink href={`/admin/positions/${pid}/evaluations`} size="sm" variant="secondary">
              See who
            </ButtonLink>
          </ActionForm>
        ),
      });
    }
  }

  if (user.role === "hiring_lead" || isHr) {
    for (const p of ps.filter((x) => ["draft", "returned"].includes(x.approvalStatus) && (x.hiringLeadId === user.id || x.createdBy === user.id || user.role === "super_admin"))) {
      todos.push({
        key: `draft-${p.id}`,
        tone: p.approvalStatus === "returned" ? "danger" : "neutral",
        icon: <FilePen />,
        title: `${p.approvalStatus === "returned" ? "Returned for changes" : "Finish and send for approval"}: ${p.title}`,
        meta: p.code,
        action: (
          <ButtonLink href={`/admin/positions/${p.id}`} size="sm">
            Open <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
  }

  if (isEd) {
    for (const p of ps.filter((x) => x.stage === 10 && x.status === "active")) {
      const b = boardRows.find((x) => x.positionId === p.id);
      if (!b?.packGeneratedAt || b.edSignedOffAt) continue;
      todos.push({
        key: `sign-${p.id}`,
        tone: "warning",
        icon: <Gavel />,
        title: `Sign off the Selection Board report for ${p.title}`,
        meta: `${p.code} · pack ready`,
        action: (
          <ButtonLink href={`/admin/positions/${p.id}/board`} size="sm">
            Review and sign <ChevronRight aria-hidden />
          </ButtonLink>
        ),
      });
    }
  }

  /* ---- Calendar: sessions and closing dates for the month on screen ---- */
  const today = pktDay(now);
  const month = typeof sp.m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : today.slice(0, 7);
  let calendar: CalendarEvent[] = [];
  if (tab === "calendar") {
    const grid = monthGrid(month);
    const from = new Date(`${grid[0]}T00:00:00+05:00`).toISOString();
    const to = new Date(`${grid[grid.length - 1]}T23:59:59+05:00`).toISOString();
    const sessions = (
      await db
        .select({ e: events, name: users.name })
        .from(events)
        .innerJoin(applications, eq(applications.id, events.applicationId))
        .innerJoin(users, eq(users.id, applications.candidateId))
        .where(and(gte(events.startsAt, from), lte(events.startsAt, to)))
        .orderBy(asc(events.startsAt))
    ).filter((r) => inScope(r.e.positionId) && !["cancelled", "declined"].includes(r.e.status));
    calendar = [
      ...sessions.map(
        ({ e, name }): CalendarEvent => ({
          id: `e-${e.id}`,
          day: pktDay(e.startsAt),
          time: formatTime(e.startsAt),
          title: `${name}, ${ROUND_LABELS[e.round].toLowerCase()}`,
          href: `/admin/positions/${e.positionId}/schedule`,
          tone: e.status === "reschedule_requested" ? "warning" : "teal",
        }),
      ),
      ...advertRows
        .filter((a) => a.status === "published" && a.closingAt >= from && a.closingAt <= to && inScope(a.positionId))
        .map(
          (a): CalendarEvent => ({
            id: `c-${a.id}`,
            day: pktDay(a.closingAt),
            title: `Closes: ${byId.get(a.positionId)?.title ?? "position"}`,
            href: `/admin/positions/${a.positionId}/advert`,
            tone: "sand",
          }),
        ),
    ];
  }

  /* ---- Done recently: this person's own actions from the audit log ---- */
  const doneRows =
    tab === "todo"
      ? await db
          .select()
          .from(auditLog)
          .where(and(eq(auditLog.userId, user.id), notInArray(auditLog.action, QUIET_ACTIONS)))
          .orderBy(desc(auditLog.id))
          .limit(40)
      : [];
  const done = doneRows.filter((r, i) => i === 0 || r.action !== doneRows[i - 1].action || r.entityId !== doneRows[i - 1].entityId).slice(0, 8);
  const doneHref = (r: (typeof doneRows)[number]) =>
    r.entity === "position" && r.entityId ? `/admin/positions/${r.entityId}` : r.entity === "application" && r.entityId ? `/admin/applications/${r.entityId}` : null;

  const pktHour = (now.getUTCHours() + 5) % 24;
  const firstName = user.name.split(" ").find((w) => !/^(Dr|Prof|Mr|Ms|Mrs|Justice|\(R\))\.?$/.test(w)) ?? user.name;
  const canCreate = ["super_admin", "hr", "hiring_lead"].includes(user.role);
  const owedTotal = [...owedByPos.values()].reduce((s, n) => s + n, 0);

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Good {pktHour < 12 ? "morning" : pktHour < 17 ? "afternoon" : "evening"}, {firstName}
          </h1>
          <p className="mt-1 text-base text-muted">
            {ROLE_LABELS[user.role]} · {todos.length ? `${plural(todos.length, "thing")} to do` : "You're all caught up"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <ButtonLink href="/admin/positions?new=1">
              <Plus aria-hidden /> New position
            </ButtonLink>
          )}
          <ButtonLink href="/admin/schedule" variant="secondary">
            <CalendarDays aria-hidden /> Schedule
          </ButtonLink>
          {user.role !== "hiring_lead" && (
            <ButtonLink href="/admin/reports" variant="secondary">
              <BarChart3 aria-hidden /> Reports
            </ButtonLink>
          )}
        </div>
      </header>

      <StatGrid>
        <Stat label="Open positions" value={active.length} hint={plural(active.reduce((s, p) => s + p.posts, 0), "post")} href="/admin?tab=positions" icon={<Briefcase />} />
        <Stat label="Applications" value={apps.length} hint={`${recent} in the last 7 days`} href="/admin/positions" icon={<Inbox />} />
        <Stat label="Sessions this week" value={upcoming.length} hint="Interviews, talks and second rounds" href="/admin?tab=calendar" icon={<CalendarClock />} tone="sand" />
        <Stat
          label="To do"
          value={todos.length}
          hint={owedTotal ? `${plural(owedTotal, "evaluation")} outstanding` : "Approvals, screening and follow-ups"}
          href="/admin?tab=todo"
          icon={<ListChecks />}
          tone={todos.length ? "warning" : "success"}
        />
      </StatGrid>

      <DashTabs
        active={tab}
        tabs={[
          { key: "todo", label: "To do", href: "/admin", icon: <ListChecks />, count: todos.length },
          { key: "calendar", label: "Calendar", href: "/admin?tab=calendar", icon: <CalendarDays />, count: upcoming.length },
          { key: "positions", label: "Positions", href: "/admin?tab=positions", icon: <Workflow />, count: active.length },
        ]}
      />

      {tab === "todo" && (
        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="To do" description="What needs you now. Approve and send reminders right here." icon={<ListChecks />} />
          {todos.length === 0 ? (
            <CardBody>
              <EmptyState title="You're all caught up">New approvals, applications and follow-ups appear here as soon as they arrive.</EmptyState>
            </CardBody>
          ) : (
            <TodoList>
              {todos.map((t) => (
                <TodoItem key={t.key} icon={t.icon} tone={t.tone} title={t.title} meta={t.meta}>
                  {t.action}
                </TodoItem>
              ))}
            </TodoList>
          )}
        </Card>


          <Card>
            <CardHeader title="Done recently" description="Your latest actions, newest first." icon={<History />} />
            {done.length === 0 ? (
              <CardBody>
                <p className="text-muted">Nothing yet. What you approve, send or change shows up here.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-hairline">
                {done.map((r) => {
                  const href = doneHref(r);
                  const label = r.action.replace(/_/g, " ");
                  const body = (
                    <>
                      <span className="flex items-start gap-2.5">
                        <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                        <span className="min-w-0">
                          <span className="block font-medium text-ink first-letter:uppercase">{label}</span>
                          {r.detail && <span className="block truncate text-sm text-muted">{r.detail}</span>}
                          <span className="block text-sm text-muted">{relativeDays(r.createdAt)}, {formatTime(r.createdAt)} PKT</span>
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <li key={r.id}>
                      {href ? (
                        <Link href={href} className="block px-5 py-3 no-underline hover:bg-off">
                          {body}
                        </Link>
                      ) : (
                        <div className="px-5 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "calendar" && (
        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-3">
            <MonthCalendar
              month={month}
              today={today}
              events={calendar}
              hrefForMonth={(m) => `/admin?tab=calendar&m=${m}`}
              hrefForDay={(d) => `/admin/schedule?date=${d}`}
            />
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-teal" aria-hidden /> Interview, talk or second round
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-warning" aria-hidden /> Candidate asked for another time
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-sand-text" aria-hidden /> Advert closing date
              </span>
              <span>Times are in PKT. Pick a day for its full schedule.</span>
            </p>
          </div>
        <Card>
          <CardHeader title="Next 7 days" icon={<CalendarClock />} actions={<Link href="/admin/schedule" className="text-sm font-medium">Day view</Link>} />
          {upcoming.length === 0 ? (
            <CardBody>
              <p className="text-muted">No sessions in the next 7 days.</p>
            </CardBody>
          ) : (
            <ul className="divide-y divide-hairline">
              {upcoming.slice(0, 8).map(({ e, name, title }) => (
                <li key={e.id}>
                  <Link href={`/admin/positions/${e.positionId}/schedule`} className="block px-5 py-3 no-underline hover:bg-off">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-ink">{name}</p>
                      <EventStatusBadge status={e.status} />
                    </div>
                    <p className="text-sm text-muted">
                      {ROUND_LABELS[e.round]} · {title}
                    </p>
                    <p className="text-sm text-ink">{formatDateTime(e.startsAt)} PKT</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        </div>
      )}

      {tab === "positions" && (
        <div className="mt-5">
      <Card>
        <CardHeader title="Where each position is" description="Every active position, its stage and applications." icon={<Workflow />} actions={<Link href="/admin/positions" className="text-sm font-medium">All positions</Link>} />
        {active.length === 0 ? (
          <CardBody>
            <p className="text-muted">No active positions.</p>
          </CardBody>
        ) : (
          <ul className="divide-y divide-hairline">
            {active.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/positions/${p.id}`} className="flex items-center gap-4 px-5 py-3 no-underline transition-colors duration-150 hover:bg-off">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{p.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <MiniStages stage={p.stage} />
                      <span className="text-sm text-muted">
                        {p.stage}. {STAGES[p.stage - 1].name}
                      </span>
                      {owedByPos.get(p.id) ? <Badge tone="warning">{plural(owedByPos.get(p.id)!, "evaluation")} due</Badge> : null}
                      {unscreened.get(p.id) ? <Badge tone="teal">{unscreened.get(p.id)} new</Badge> : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-ink">{appsByPos.get(p.id) ?? 0}</p>
                    <p className="text-sm text-muted">applied</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
        </div>
      )}
    </>
  );
}
