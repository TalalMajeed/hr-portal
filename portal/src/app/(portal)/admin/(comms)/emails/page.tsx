import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { CalendarDays, ChevronDown, Search, Tag, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { emails, emailTemplates, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { PKT } from "@/lib/constants";
import { FROM_ADDRESS, mailConfigured } from "@/lib/email";
import { formatDateTime, formatShortDate, formatTime } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Input, Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/components/ui/cn";
import { EmailList, type EmailGroup, type EmailItem } from "@/components/emails/email-list";

export const metadata: Metadata = { title: "Emails" };

const GROUPS = [
  { value: "day", label: "Day", icon: <CalendarDays aria-hidden /> },
  { value: "type", label: "Type", icon: <Tag aria-hidden /> },
  { value: "to", label: "Recipient", icon: <UserRound aria-hidden /> },
] as const;
type GroupBy = (typeof GROUPS)[number]["value"];

const STEP = 100;
const dayKey = (d: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: PKT }).format(new Date(d));
const longDate = (d: string) => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: PKT }).format(new Date(d));

export default async function EmailsPage({ searchParams }: PageProps<"/admin/emails">) {
  await requireUser(["super_admin", "hr"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const kind = typeof sp.kind === "string" ? sp.kind : "";
  const groupBy: GroupBy = sp.g === "type" || sp.g === "to" ? sp.g : "day";
  const limit = Math.min(1000, Math.max(STEP, Number(typeof sp.n === "string" ? sp.n : STEP) || STEP));

  const where: SQL[] = [];
  if (q) where.push(or(ilike(emails.toEmail, `%${q}%`), ilike(emails.subject, `%${q}%`))!);
  if (kind) where.push(eq(emails.templateKey, kind));
  const filter = where.length ? and(...where) : undefined;

  const rows = await db
    .select({ e: emails, name: users.name })
    .from(emails)
    .leftJoin(users, eq(users.id, emails.toUserId))
    .where(filter)
    .orderBy(desc(emails.id))
    .limit(limit);
  const total = (await db.select({ c: sql<number>`count(*)::int` }).from(emails).where(filter))[0]?.c ?? 0;
  const kinds = await db.select({ key: emailTemplates.key, name: emailTemplates.name }).from(emailTemplates).orderBy(emailTemplates.name);
  const names = new Map(kinds.map((k) => [k.key, k.name]));

  const now = new Date();
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const groups = new Map<string, EmailGroup>();
  for (const { e, name } of rows) {
    const day = dayKey(e.createdAt);
    const item: EmailItem = {
      id: e.id,
      subject: e.subject,
      toEmail: e.toEmail,
      toName: name ?? "",
      kindKey: e.templateKey,
      kind: names.get(e.templateKey) ?? "Custom message",
      when: groupBy === "day" ? formatTime(e.createdAt) : formatShortDate(e.createdAt),
      sentAt: `${formatDateTime(e.createdAt)} PKT`,
      body: e.body,
      attachments: e.attachments,
      applicationId: e.applicationId,
    };
    const g =
      groupBy === "day"
        ? { key: day, label: day === today ? "Today" : day === yesterday ? "Yesterday" : longDate(e.createdAt), hint: day === today || day === yesterday ? longDate(e.createdAt) : undefined }
        : groupBy === "type"
          ? { key: e.templateKey || "custom", label: item.kind, hint: undefined }
          : { key: e.toEmail.toLowerCase(), label: name || e.toEmail, hint: name ? e.toEmail : undefined };
    const existing = groups.get(g.key);
    if (existing) existing.items.push(item);
    else groups.set(g.key, { ...g, items: [item] });
  }
  // Days stay newest first; types and recipients lead with the busiest group.
  const list = groupBy === "day" ? [...groups.values()] : [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));

  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const all = { q, kind, g: groupBy === "day" ? "" : groupBy, ...over };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    const qs = p.toString();
    return qs ? `/admin/emails?${qs}` : "/admin/emails";
  };
  const filtered = !!(q || kind);

  return (
    <>
      <PageHeader title="Emails" description={`Every email the portal sent, from ${FROM_ADDRESS}. A copy stays with the record.`} />
      {!mailConfigured() && (
        <Notice tone="warning" className="mb-5">
          Email delivery isn&apos;t connected yet, so these emails are stored here and in each candidate&apos;s messages but not sent. Set the SMTP settings on the server to deliver them.
        </Notice>
      )}

      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-white p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <Form action="/admin/emails" className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]" role="search">
          {groupBy !== "day" && <input type="hidden" name="g" value={groupBy} />}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input name="q" type="search" defaultValue={q} placeholder="Search recipient or subject" aria-label="Search emails" className="pl-9" />
          </div>
          <Select name="kind" defaultValue={kind} aria-label="Type of email">
            <option value="">All types</option>
            {kinds.map((k) => (
              <option key={k.key} value={k.key}>
                {k.name}
              </option>
            ))}
          </Select>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary">
              Filter
            </Button>
            {filtered && (
              <ButtonLink href={href({ q: "", kind: "" })} variant="ghost">
                Clear
              </ButtonLink>
            )}
          </div>
        </Form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Group by</span>
          <ul className="flex rounded-lg border border-line bg-off/60 p-0.5" aria-label="Group emails by">
            {GROUPS.map((g) => (
              <li key={g.value}>
                <Link
                  href={href({ g: g.value === "day" ? "" : g.value })}
                  aria-current={groupBy === g.value ? "true" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm font-medium no-underline transition-colors duration-150 [&_svg]:size-3.5",
                    groupBy === g.value ? "border-line bg-white text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {g.icon}
                  {g.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={filtered ? "No emails match" : "No emails yet"} action={filtered ? <ButtonLink href={href({ q: "", kind: "" })} variant="secondary">Show all emails</ButtonLink> : undefined}>
          {filtered ? "Try another search or type." : "Emails appear here as soon as the portal sends one."}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            {rows.length < total ? `Showing the latest ${rows.length} of ${total} emails` : `${total} ${total === 1 ? "email" : "emails"}`} in {list.length} {list.length === 1 ? "group" : "groups"}
            {filtered ? " for this filter" : ""}. Select an email to read it.
          </p>
          <EmailList groups={list} groupBy={groupBy} openAll={filtered} />
          {rows.length < total && (
            <div className="mt-4 flex justify-center">
              <ButtonLink href={href({ n: String(limit + STEP) })} variant="secondary" scroll={false}>
                <ChevronDown aria-hidden /> Show {Math.min(STEP, total - rows.length)} more
              </ButtonLink>
            </div>
          )}
        </>
      )}
    </>
  );
}
