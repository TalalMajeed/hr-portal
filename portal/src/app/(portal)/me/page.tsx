import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { maxUploadBytes } from "@/lib/uploads";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { ArrowRight, Briefcase, CalendarDays, FilePen, FileUp, Gift, ListTodo, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { adverts, applications, documentRequests, events, offers, positions, type ApplicationStatus } from "@/lib/db/schema";
import { advertIsOpen, getProfile, invitationCutoff, profileDocuments, profileProgress } from "@/lib/candidate";
import { ACCEPT_ATTR } from "@/lib/uploads";
import { firstName, formatDate, formatDateTime, formatShortDate, relativeDays } from "@/lib/format";
import { fulfilDocumentRequestAction, withdrawApplicationAction } from "@/actions/candidate";
import { PageHeader } from "@/components/ui/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Stat, StatGrid } from "@/components/ui/stat";
import { ApplicationStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Input } from "@/components/ui/field";
import { cn } from "@/components/ui/cn";
import { InvitationCard } from "@/components/candidate/invitation-card";
import { OfferCard } from "@/components/candidate/offer-card";
import { TodoItem, TodoList } from "@/components/dashboard/role-todo";
import { ProfileChecklist } from "@/components/candidate/profile-checklist";
import { ClickableRow } from "@/components/ui/clickable-row";
import { Notice } from "@/components/ui/notice";

export const metadata: Metadata = { title: "Dashboard" };

const STEPS = ["Applied", "Under review", "Shortlisted", "Interview", "Decision"];

/** Where an application sits on the five steps a candidate sees. */
function stepOf(status: ApplicationStatus) {
  switch (status) {
    case "applied":
      return 0;
    case "under_review":
      return 1;
    case "shortlisted":
      return 2;
    case "interview_scheduled":
    case "talk_scheduled":
      return 3;
    case "selected":
    case "not_selected":
      return 4;
    default:
      return -1;
  }
}

function Steps({ status }: { status: ApplicationStatus }) {
  const at = stepOf(status);
  if (at < 0) return null;
  const ended = status === "not_selected";
  return (
    <ol className="mt-3 grid grid-cols-5 gap-1.5" aria-label={`Step ${at + 1} of 5: ${STEPS[at]}`}>
      {STEPS.map((label, i) => (
        <li key={label} className="min-w-0">
          <div className={cn("h-1 rounded-full", i < at ? "bg-teal" : i === at ? (ended ? "bg-muted" : "bg-teal-dark") : "bg-hairline")} />
          <p className={cn("mt-1 truncate text-xs", i === at ? "font-semibold text-ink" : i < at ? "text-ink" : "text-muted")}>{label}</p>
        </li>
      ))}
    </ol>
  );
}

export default async function CandidateDashboard() {
  const user = await requireUser(["candidate"]);
  const profile = await getProfile(user.id);
  const progress = profileProgress(user, profile, await profileDocuments(user.id));

  // Until the profile is complete, the dashboard is the list of steps; the rest opens after.
  if (!progress.complete) {
    const left = progress.items.filter((i) => i.required && !i.done);
    return (
      <>
        <PageHeader
          title={`Welcome, ${firstName(user.name)}`}
          description="Complete your profile once and use it for every application. These are the steps; each one opens its section of My profile."
          actions={
            <ButtonLink href={`/me/profile#${left[0]?.section ?? "personal"}`}>
              {progress.done === 0 ? "Start my profile" : "Continue my profile"} <ArrowRight aria-hidden />
            </ButtonLink>
          }
        />
        <div className="grid gap-6">
          <Notice tone="info" title={`${progress.done} of ${progress.total} required steps done`}>
            {left.length === 1 ? `One step left: ${left[0].label.toLowerCase()}.` : `${left.length} steps left.`} Applications and the rest of the portal open once every
            required step is done. Everything saves as you go, so you can stop and come back.
          </Notice>
          <ProfileChecklist items={progress.items} limitMb={(await maxUploadBytes()) / 1024 / 1024} />
        </div>
      </>
    );
  }
  const apps = await db
    .select({ app: applications, position: positions, advert: adverts })
    .from(applications)
    .innerJoin(positions, eq(positions.id, applications.positionId))
    .leftJoin(adverts, eq(adverts.positionId, positions.id))
    .where(eq(applications.candidateId, user.id))
    .orderBy(desc(applications.updatedAt));
  const appIds = apps.map((a) => a.app.id);
  const titleOf = (applicationId: number) => apps.find((a) => a.app.id === applicationId)?.position.title ?? "";

  const invitations = appIds.length
    ? (await db
        .select()
        .from(events)
        .where(and(inArray(events.applicationId, appIds), ne(events.status, "cancelled")))
        .orderBy(events.startsAt)).filter((e) => e.startsAt > invitationCutoff() && e.status !== "completed")
    : [];
  const needsReply = invitations.filter((e) => e.status === "invited");
  const settled = invitations.filter((e) => e.status !== "invited");
  const myOffers = appIds.length ? await db.select().from(offers).where(inArray(offers.applicationId, appIds)) : [];
  const openOffers = myOffers.filter((o) => o.status === "sent");
  const requests = appIds.length
    ? await db.select().from(documentRequests).where(and(inArray(documentRequests.applicationId, appIds), eq(documentRequests.status, "open")))
    : [];
  const drafts = apps.filter((a) => a.app.status === "draft" && advertIsOpen(a.advert));
  // Started but never sent before the post closed: still listed, so nothing silently disappears.
  const lapsed = apps.filter((a) => a.app.status === "draft" && !advertIsOpen(a.advert));
  const submitted = apps.filter((a) => a.app.status !== "draft");
  const active = submitted.filter((a) => !["withdrawn", "not_selected"].includes(a.app.status));

  // Every required item is done by now; the rest are optional extras.
  const optional = progress.items.filter((i) => !i.required && !i.done).map((i) => i.label.toLowerCase());
  const nextSession = invitations.find((e) => e.status === "confirmed" || e.status === "invited");

  const todoCount = openOffers.length + needsReply.length + requests.length + drafts.length ;

  return (
    <>
      <PageHeader
        title={`Welcome, ${firstName(user.name)}`}
        description="What needs your attention, then every application you have started or sent."
        actions={
          <ButtonLink href="/#positions">
            <Briefcase aria-hidden /> Browse jobs
          </ButtonLink>
        }
      />

      <div className="grid gap-6">
        <StatGrid>
          <Stat label="Active applications" value={active.length} hint={`${submitted.length} submitted in total`} icon={<FilePen />} />
          <Stat
            label="Next session"
            value={nextSession ? formatShortDate(nextSession.startsAt) : "None"}
            hint={nextSession ? `${nextSession.status === "confirmed" ? "Confirmed" : "Waiting for your reply"}` : "No sessions scheduled"}
            icon={<CalendarDays />}
            tone={nextSession?.status === "invited" ? "warning" : "teal"}
          />
          <Stat label="To do" value={todoCount} hint={todoCount ? "Listed below" : "You're all caught up"} icon={<ListTodo />} tone={todoCount ? "warning" : "success"} />
          <Stat label="Profile" value="Complete" hint={optional.length ? `Optional: ${optional.join(", ")}` : "Every section filled in"} icon={<UserRound />} href="/me/profile" tone="success" />
        </StatGrid>

        <Card>
          <CardHeader icon={<ListTodo />} title="Next steps" description={todoCount ? `${todoCount} ${todoCount === 1 ? "thing needs" : "things need"} your attention` : "Nothing needs your attention right now"} />
          {todoCount === 0 ? (
            <CardBody>
              <p className="text-muted">You&apos;re all caught up. Invitations, offers and requests from HR appear here.</p>
            </CardBody>
          ) : (
            <TodoList>
              {openOffers.map((o) => (
                <TodoItem key={`offer-${o.id}`} icon={<Gift />} tone="success" title="You have an offer" meta={`Sent ${formatDate(o.sentAt)}`}>
                  <OfferCard offer={o} positionTitle={titleOf(o.applicationId)} embedded />
                </TodoItem>
              ))}
              {needsReply.map((e) => (
                <TodoItem key={`inv-${e.id}`} icon={<CalendarDays />} tone="warning" title="Reply to your invitation" meta={relativeDays(e.startsAt)}>
                  <InvitationCard event={e} positionTitle={titleOf(e.applicationId)} timezone={profile.timezone} embedded />
                </TodoItem>
              ))}
              {requests.map((r) => (
                <TodoItem key={`req-${r.id}`} icon={<FileUp />} tone="warning" title={`Upload: ${r.label}`} meta={`HR asked for this for ${titleOf(r.applicationId)}. PDF, JPG or PNG.`}>
                  <ActionForm action={fulfilDocumentRequestAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="requestId" value={r.id} />
                    <Input type="file" name="file" accept={ACCEPT_ATTR} required aria-label={`File for ${r.label}`} className="h-auto max-w-xs py-1.5" />
                    <SubmitButton size="sm" pendingText="Uploading…">
                      Upload
                    </SubmitButton>
                  </ActionForm>
                </TodoItem>
              ))}
              {drafts.map(({ app, position, advert }) => (
                <TodoItem
                  key={`draft-${app.id}`}
                  icon={<FilePen />}
                  title={`Finish your application: ${position.title}`}
                  meta={advert ? `Closes ${formatDateTime(advert.closingAt)} PKT (${relativeDays(advert.closingAt)})` : undefined}
                >
                  <ButtonLink href={`/me/apply/${position.code}`} size="sm">
                    Continue application
                  </ButtonLink>
                </TodoItem>
              ))}
            </TodoList>
          )}
        </Card>

        {settled.length > 0 && (
          <Card>
            <CardHeader icon={<CalendarDays />} title="Upcoming sessions" description="Interviews, talks and second rounds you've replied to" />
            <div className="grid gap-4 p-5 lg:grid-cols-2">
              {settled.map((e) => (
                <InvitationCard key={e.id} event={e} positionTitle={titleOf(e.applicationId)} timezone={profile.timezone} />
              ))}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader
            icon={<Briefcase />}
            title="My applications"
            description={[drafts.length ? `${drafts.length} in progress` : "", submitted.length ? `${submitted.length} submitted` : ""].filter(Boolean).join(" · ") || undefined}
            actions={
              <ButtonLink href="/#positions" size="sm" variant="secondary">
                Find another job
              </ButtonLink>
            }
          />
          {apps.length === 0 ? (
            <div className="p-5">
              <EmptyState title="You haven't applied yet" action={<ButtonLink href="/#positions">See open positions</ButtonLink>}>
                Your profile is reused for every application, so applying takes a few minutes once it&apos;s complete.
              </EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {drafts.map(({ app, position, advert }) => (
                <ClickableRow as="li" href={`/me/apply/${position.code}`} key={app.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-off/60">
                  <div className="min-w-0">
                    <Link href={`/me/apply/${position.code}`} className="font-medium text-ink no-underline hover:underline">
                      {position.title}
                    </Link>
                    <p className="text-sm text-muted">
                      {position.department} · started {formatShortDate(app.createdAt)} · not submitted yet
                      {advert ? ` · closes ${formatDate(advert.closingAt)} (${relativeDays(advert.closingAt)})` : ""}
                    </p>
                  </div>
                  <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
                    <Badge tone="warning">Draft</Badge>
                    <ActionForm action={withdrawApplicationAction} showSuccess={false}>
                      <input type="hidden" name="applicationId" value={app.id} />
                      <ConfirmButton question="Discard this draft?" confirmText="Discard">
                        Discard
                      </ConfirmButton>
                    </ActionForm>
                    <ButtonLink href={`/me/apply/${position.code}`} size="sm">
                      Continue
                    </ButtonLink>
                  </div>
                </ClickableRow>
              ))}
              {lapsed.map(({ app, position, advert }) => (
                <li key={app.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{position.title}</p>
                    <p className="text-sm text-muted">
                      {position.department} · started {formatShortDate(app.createdAt)}
                      {advert ? ` · closed ${formatDate(advert.closingAt)}` : ""}
                    </p>
                  </div>
                  <Badge>Closed before you submitted</Badge>
                </li>
              ))}
              {submitted.map(({ app, position }) => (
                <ClickableRow as="li" href={`/me/applications/${app.id}`} key={app.id} className="px-5 py-4 transition-colors hover:bg-off/60">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/me/applications/${app.id}`} className="font-medium text-ink no-underline hover:underline">
                        {position.title}
                      </Link>
                      <p className="text-sm text-muted">
                        {position.department} · {app.appNo} · submitted {formatShortDate(app.submittedAt)}
                      </p>
                    </div>
                    <ApplicationStatusBadge status={app.status} />
                  </div>
                  <Steps status={app.status} />
                </ClickableRow>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
