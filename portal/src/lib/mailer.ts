import "server-only";
import { createTransport, type Transporter } from "nodemailer";

/**
 * Outgoing mail. The portal's own mail server (SMTP) is used when SMTP_HOST, SMTP_USER and
 * SMTP_PASS are set; Resend's HTTP API is the fallback when only RESEND_API_KEY is set.
 * With neither, nothing is sent and emails stay in the portal record.
 *
 * The password is read from the environment at send time and never logged, returned or
 * stored. Set it on Vercel as a sensitive variable, so it cannot be read back.
 */
export type MailProvider = "mailpit" | "smtp" | "resend";

const env = (key: string) => process.env[key]?.trim() ?? "";

/**
 * Local demonstrations: with MAILPIT_INBOX set, every email goes to the Mailpit server on this
 * machine (SMTP on localhost:1025, inbox at http://localhost:8025) and lands in that one mailbox,
 * whoever it was addressed to. The original recipient stays visible as the name on the To line.
 * Never active on Vercel Production.
 */
export function mailpitInbox() {
  return process.env.VERCEL_ENV === "production" ? "" : env("MAILPIT_INBOX").toLowerCase();
}

export function mailProvider(): MailProvider | null {
  if (mailpitInbox()) return "mailpit";
  if (env("SMTP_HOST") && env("SMTP_USER") && process.env.SMTP_PASS) return "smtp";
  if (env("RESEND_API_KEY")) return "resend";
  return null;
}

/** The address mail is sent from: MAIL_FROM, or the SMTP account itself. */
export function fromAddress() {
  return env("MAIL_FROM") || env("SMTP_USER") || "careers@du.edu.pk";
}

const FROM_NAME = () => env("MAIL_FROM_NAME") || "Daanish University";

/**
 * Addresses that can never receive mail: the reserved test and example domains (RFC 2606)
 * and the portal's own placeholders. Skipping them avoids bounces from test accounts.
 */
export function isUndeliverable(address: string) {
  const domain = address.split("@").pop()?.toLowerCase() ?? "";
  return (
    !domain ||
    domain === "placeholder.local" ||
    /\.(test|example|invalid|localhost|local)$/.test(domain) ||
    /^example\.(com|net|org)$/.test(domain)
  );
}

let transporter: Transporter | null = null;
let transporterKey = "";

let mailpitTransporter: Transporter | null = null;

function mailpit() {
  mailpitTransporter ??= createTransport({
    host: env("MAILPIT_HOST") || "127.0.0.1",
    port: Number(env("MAILPIT_PORT")) || 1025,
    secure: false,
    ignoreTLS: true,
    connectionTimeout: 5_000,
    logger: false,
    debug: false,
  });
  return mailpitTransporter;
}

function smtp() {
  const port = Number(env("SMTP_PORT")) || 465;
  const key = `${env("SMTP_HOST")}:${port}:${env("SMTP_USER")}`;
  if (!transporter || transporterKey !== key) {
    transporter = createTransport({
      host: env("SMTP_HOST"),
      port,
      // 465 is TLS from the first byte; any other port must upgrade with STARTTLS or fail.
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user: env("SMTP_USER"), pass: process.env.SMTP_PASS ?? "" },
      tls: { minVersion: "TLSv1.2" },
      // A slow mail server must not hold up the request that sent the email.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      logger: false,
      debug: false,
    });
    transporterKey = key;
  }
  return transporter;
}

/** Removes the password from an error message, in case a server ever echoes it back. */
function clean(message: string) {
  const pass = process.env.SMTP_PASS;
  const text = pass ? message.split(pass).join("[hidden]") : message;
  return text.replace(/\s+/g, " ").slice(0, 300);
}

export type DeliveryResult = { ok: true; skipped?: boolean } | { ok: false; error: string };

/** A calendar invitation sent with the email, so mail apps offer to add it to the calendar. */
export type CalendarAttachment = { filename: string; content: string; method: "REQUEST" | "CANCEL" };

/** Sends one email, as plain text plus an HTML version when given. Never throws: the result says whether it went. */
export async function deliverMail(
  to: string,
  subject: string,
  text: string,
  { html, calendar }: { html?: string; calendar?: CalendarAttachment } = {},
): Promise<DeliveryResult> {
  const provider = mailProvider();
  if (!provider) return { ok: true, skipped: true };
  // Mailpit catches everything, test addresses included.
  if (provider !== "mailpit" && isUndeliverable(to)) return { ok: true, skipped: true };
  const from = { name: FROM_NAME(), address: fromAddress() };
  const icalEvent = calendar ? { filename: calendar.filename, method: calendar.method, content: calendar.content } : undefined;
  try {
    if (provider === "mailpit") {
      await mailpit().sendMail({ from, to: { name: to, address: mailpitInbox() }, subject, text, html, icalEvent, headers: { "X-Original-To": to } });
      return { ok: true };
    }
    if (provider === "smtp") {
      const info = await smtp().sendMail({ from, to, subject, text, html, icalEvent });
      if (info.rejected?.length) return { ok: false, error: `The mail server refused ${to}.` };
      return { ok: true };
    }
    const attachments = calendar ? [{ filename: calendar.filename, content: Buffer.from(calendar.content).toString("base64") }] : undefined;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${FROM_NAME()} <${fromAddress()}>`, to: [to], subject, text, html, attachments }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { ok: false, error: clean(`${res.status} ${(await res.text()).slice(0, 200)}`) };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: clean(e instanceof Error ? e.message : "Unknown error") };
  }
}

/** Signs in to the mail server without sending anything, to check the settings. */
export async function verifyMail(): Promise<DeliveryResult> {
  if (mailProvider() === "mailpit") {
    try {
      await mailpit().verify();
      return { ok: true };
    } catch {
      return { ok: false, error: "Mailpit isn't running. Start it with: mailpit" };
    }
  }
  if (mailProvider() !== "smtp") return { ok: false, error: "The portal is not set up to send through a mail server." };
  try {
    await smtp().verify();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: clean(e instanceof Error ? e.message : "Unknown error") };
  }
}

/** A line for the Settings page: how mail goes out, without any secret. */
export function mailDescription() {
  const provider = mailProvider();
  if (provider === "mailpit") return `Local demonstration: every email goes to ${mailpitInbox()} in Mailpit (http://localhost:8025), whoever it is addressed to.`;
  if (provider === "smtp") return `Sent through ${env("SMTP_HOST")} from ${fromAddress()}, with a copy kept in the record.`;
  if (provider === "resend") return `Sent through Resend from ${fromAddress()}, with a copy kept in the record.`;
  return "Not connected. Emails are kept in the portal record but not sent. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM to send them.";
}
