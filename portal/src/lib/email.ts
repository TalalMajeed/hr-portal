import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { emails, emailTemplates } from "@/lib/db/schema";
import { audit } from "@/lib/audit";
import { deliverMail, fromAddress, mailProvider, type CalendarAttachment } from "@/lib/mailer";
import { emailHtml } from "@/lib/email-html";

export const FROM_ADDRESS = fromAddress();

/** True when real delivery is set up. Without it, emails are kept in the portal record only. */
export function mailConfigured() {
  return mailProvider() !== null;
}

/** The email as HTML in the portal's look, built from its plain text. */
export function renderEmailHtml(subject: string, body: string) {
  return emailHtml({ subject, body, logoUrl: appUrl("/du-logo.png"), siteUrl: appUrl("/") });
}

/** Delivers the email. A failure is written to the audit log; the copy in the record stays either way. */
async function deliver(to: string, subject: string, body: string, emailId: number, calendar?: CalendarAttachment) {
  const result = await deliverMail(to, subject, body, { html: renderEmailHtml(subject, body), calendar });
  if (!result.ok) await audit(null, "email_failed", "email", emailId, result.error);
}

/** Links in emails always use the portal's public address, careers.du.edu.pk, in production. */
export function appUrl(path = "") {
  const fallback = process.env.VERCEL_ENV === "production" ? "https://careers.du.edu.pk" : "http://localhost:3000";
  const base = (process.env.APP_URL?.trim() || fallback).replace(/\/+$/, "");
  return `${base}${path}`;
}

/** Replaces {{name}} placeholders. Unknown placeholders are left blank. */
export function renderTemplate(text: string, vars: Record<string, string | number | null | undefined>) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
    const v = vars[key];
    return v === null || v === undefined ? "" : String(v);
  });
}

type Recipient = { email: string; userId?: number | null };
type Context = {
  applicationId?: number | null;
  positionId?: number | null;
  attachments?: { name: string; url: string }[];
  /** A calendar invitation sent with the email (mail apps offer to add it). */
  calendar?: CalendarAttachment;
};

/**
 * Sends an email and keeps a copy in the record (HR sees it under Emails, the candidate
 * in the notifications). Delivery happens only when a mail server or Resend is set up (lib/mailer).
 */
export async function sendEmail(to: Recipient, subject: string, body: string, ctx: Context & { templateKey?: string } = {}) {
  const row = (await db
    .insert(emails)
    .values({
      toEmail: to.email,
      toUserId: to.userId ?? null,
      subject,
      body,
      templateKey: ctx.templateKey ?? "",
      applicationId: ctx.applicationId ?? null,
      positionId: ctx.positionId ?? null,
      attachments: ctx.attachments ?? [],
    })
    .returning({ id: emails.id })
    )[0];
  await audit(null, "email_sent", "email", row.id, `${ctx.templateKey || "custom"} to ${to.email}: ${subject}`);
  await deliver(to.email, subject, body, row.id, ctx.calendar);
  return row.id;
}

/** Sends an email from an HR-editable template. */
export async function sendTemplate(key: string, to: Recipient, vars: Record<string, string | number | null | undefined>, ctx: Context = {}) {
  const tpl = (await db.select().from(emailTemplates).where(eq(emailTemplates.key, key)))[0];
  if (!tpl) throw new Error(`Email template "${key}" is missing.`);
  const allVars = { portal_url: appUrl(), ...vars };
  return await sendEmail(to, renderTemplate(tpl.subject, allVars), renderTemplate(tpl.body, allVars), { ...ctx, templateKey: key });
}
