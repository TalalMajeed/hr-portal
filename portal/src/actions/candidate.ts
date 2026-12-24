"use server";

import { cleanPhone } from "@/lib/phone";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  adverts,
  applications,
  applicationStatusHistory,
  candidateProfiles,
  documentRequests,
  documents,
  events,
  offers,
  positions,
  users,
} from "@/lib/db/schema";
import { assertUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { sendTemplate } from "@/lib/email";
import { buildSnapshot, nextAppNo, setApplicationStatus } from "@/lib/applications";
import { readDetails } from "@/lib/candidate-details";
import { ANSWER_MAX, REFERENCES_NEEDED } from "@/lib/apply";
import { setStage } from "@/lib/positions";
import { isFile, saveUpload } from "@/lib/uploads";
import { detectDuplicate } from "@/lib/duplicates";
import { advertIsOpen, currentCv, emailHr, getProfile, profileDocuments } from "@/lib/candidate";
import { documentKindLabel, ROUND_LABELS, TIMEZONES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { done, fail, safe, str, type ActionState } from "@/lib/action-state";

/* ------------------------------------------------------------------ */
/* Profile (C1, C2, C4, C12)                                           */
/* ------------------------------------------------------------------ */

const contactSchema = z.object({
  name: z.string().min(2, "Enter your full name.").max(120),
  phone: z.string().refine((v) => !!cleanPhone(v), "Enter a mobile number with country code.").transform((v) => cleanPhone(v)!),
});

/** Saves the name and phone fields that pass, and returns an error for each one that doesn't. */
async function saveContact(userId: number, fd: FormData) {
  const errors: Record<string, string> = {};
  const ok: { name?: string; phone?: string } = {};
  for (const key of ["name", "phone"] as const) {
    const r = contactSchema.shape[key].safeParse(str(fd, key));
    if (r.success) ok[key] = r.data;
    else errors[key] = r.error.issues[0].message;
  }
  if (Object.keys(ok).length) await db.update(users).set(ok).where(eq(users.id, userId));
  return errors;
}

async function saveProfile(userId: number, values: Partial<typeof candidateProfiles.$inferInsert>) {
  const set = { ...values, updatedAt: new Date().toISOString() };
  await db.insert(candidateProfiles).values({ ...set, userId }).onConflictDoUpdate({ target: candidateProfiles.userId, set });
}

/**
 * Saves personal, education and job details as the candidate types. A name or phone number that
 * doesn't pass keeps its last saved value; every problem comes back as a field error.
 */
export async function savePersonalAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["candidate"]);
    const details = readDetails(fd, await getProfile(user.id));
    const fieldErrors = { ...details.errors, ...(await saveContact(user.id, fd)) };
    const timezone = str(fd, "timezone");
    await saveProfile(user.id, { ...details.values, timezone: TIMEZONES.some((t) => t.value === timezone) ? timezone : "Asia/Karachi" });
    await audit(user.id, "profile_updated", "user", user.id, "personal, education and job details");
    revalidatePath("/me/profile");
    if (Object.keys(fieldErrors).length) return fail("Saved, except the fields marked below.", fieldErrors);
    return done("Saved.");
  });
}

const referencesSchema = z.array(
  z.object({
    name: z.string().trim().min(2, "Each reference needs a name."),
    designation: z.string().trim().max(300).default(""),
    organisation: z.string().trim().max(300).default(""),
    email: z.union([z.literal(""), z.email("Enter a valid reference email.")]).default(""),
    phone: z.string().trim().max(40).default(""),
  }),
);

export async function saveReferencesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["candidate"]);
    let raw: unknown;
    try {
      raw = JSON.parse(str(fd, "rows") || "[]");
    } catch {
      return fail("Couldn't read the form. Reload the page and try again.");
    }
    const parsed = referencesSchema.safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const row = typeof first.path[0] === "number" ? ` (entry ${first.path[0] + 1})` : "";
      return fail(`${first.message}${row}`);
    }
    await saveProfile(user.id, { references: parsed.data });
    await audit(user.id, "profile_updated", "user", user.id, "references");
    revalidatePath("/me/profile");
    return done("Saved.");
  });
}

/**
 * Takes a profile document off the profile. A file that a submitted application still lists
 * stays for that application; any other is deleted.
 */
async function releaseProfileDocument(userId: number, id: number) {
  const doc = (await db.select().from(documents).where(eq(documents.id, id)))[0];
  if (!doc || doc.ownerUserId !== userId || doc.applicationId) return;
  const referenced = (await db.select({ snapshot: applications.snapshot }).from(applications).where(eq(applications.candidateId, userId))).some((a) =>
    a.snapshot?.documents.some((d) => d.id === id),
  );
  if (referenced) {
    await db.update(documents).set({ ownerUserId: null, label: `${doc.label || documentKindLabel(doc.kind)} (replaced on the profile)` }).where(eq(documents.id, id));
  } else {
    await db.delete(documents).where(eq(documents.id, id));
  }
  await audit(userId, "document_removed", "document", id, doc.filename);
}

export type ProfileUploadResult = { ok: true; doc: { id: number; filename: string } } | { ok: false; error: string };

/** Uploads the CV the moment the candidate picks it. It replaces the earlier one. */
export async function uploadProfileFileAction(fd: FormData): Promise<ProfileUploadResult> {
  const user = await assertUser(["candidate"]);
  const file = fd.get("file");
  if (!isFile(file)) return { ok: false, error: "Choose a file to upload." };
  const r = await saveUpload(file, { kind: "cv", ownerUserId: user.id, uploadedBy: user.id, label: "CV" });
  if (!r.ok) return { ok: false, error: r.error };
  for (const d of await profileDocuments(user.id)) if (d.kind === "cv" && d.id !== r.id) await releaseProfileDocument(user.id, d.id);
  revalidatePath("/me/profile");
  refresh();
  return { ok: true, doc: { id: r.id, filename: file.name } };
}

/* ------------------------------------------------------------------ */
/* Apply (C5 to C8)                                                    */
/* ------------------------------------------------------------------ */

/** B3: opening the application form starts a draft, so the candidate finds it on their dashboard later. */
export async function startApplicationAction(positionId: number): Promise<void> {
  const user = await assertUser(["candidate"]);
  if (!Number.isInteger(positionId) || !user.emailVerified) return;
  const row = (
    await db
      .select({ position: positions, advert: adverts })
      .from(positions)
      .innerJoin(adverts, eq(adverts.positionId, positions.id))
      .where(eq(positions.id, positionId))
  )[0];
  if (!row || !row.advert.publishedAt || !advertIsOpen(row.advert)) return;
  const created = await db
    .insert(applications)
    .values({ positionId, candidateId: user.id, status: "draft", answers: {}, consent: false })
    .onConflictDoNothing()
    .returning({ id: applications.id });
  if (!created.length) return;
  await audit(user.id, "draft_started", "application", created[0].id, row.position.code);
  revalidatePath("/me");
}

export async function saveApplicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["candidate"]);
    const intent = str(fd, "intent") === "submit" ? "submit" : "draft";
    const positionId = Number(str(fd, "positionId"));
    const row = (await db
      .select({ position: positions, advert: adverts })
      .from(positions)
      .innerJoin(adverts, eq(adverts.positionId, positions.id))
      .where(eq(positions.id, positionId))
      )[0];
    if (!row) return fail("This position no longer exists.");
    const { position, advert } = row;
    if (!advertIsOpen(advert)) return fail("This position has closed and no longer takes applications.");
    if (!user.emailVerified) return fail("Verify your email before you apply.");

    let app = (await db
      .select()
      .from(applications)
      .where(and(eq(applications.positionId, position.id), eq(applications.candidateId, user.id)))
      )[0];
    if (app && app.status !== "draft") return fail(`You have already applied for this post (${app.appNo}). Only one application per post is allowed.`);

    const answers: Record<string, string> = {};
    for (const q of advert.questions) answers[q.key] = str(fd, q.key).slice(0, ANSWER_MAX);
    const consent = fd.get("consent") === "on";

    if (!app) {
      app = (await db.insert(applications).values({ positionId: position.id, candidateId: user.id, status: "draft", answers, consent }).returning())[0];
      await audit(user.id, "draft_started", "application", app.id, position.code);
    } else {
      await db.update(applications).set({ answers, consent, updatedAt: new Date().toISOString() }).where(eq(applications.id, app.id));
    }

    // Details and references are kept on the profile, so the next application starts filled in.
    const profile = await getProfile(user.id);
    const details = readDetails(fd, profile);
    const errors = { ...details.errors, ...(await saveContact(user.id, fd)) };
    const typed = Array.from({ length: REFERENCES_NEEDED }, (_, i) => ({
      name: str(fd, `ref${i}_name`).slice(0, 120),
      email: str(fd, `ref${i}_email`).slice(0, 200),
      organisation: str(fd, `ref${i}_organisation`).slice(0, 300),
      designation: "",
      phone: "",
    }));
    const saved = profile.references;
    const references = [
      ...typed.map((r, i) => {
        // The form shows position and organisation as one line; keep them apart if nobody changed it.
        const old = saved[i];
        const same = old && [old.designation, old.organisation].filter(Boolean).join(", ") === r.organisation;
        return { ...r, ...(same ? { designation: old.designation, organisation: old.organisation } : {}), phone: old && old.email === r.email ? old.phone : "" };
      }),
      ...saved.slice(REFERENCES_NEEDED),
    ].filter((r) => r.name || r.email || r.organisation);
    await saveProfile(user.id, { ...details.values, references });

    // Post-specific uploads go on the application itself.
    for (const u of advert.extraUploads) {
      const file = fd.get(`upload_${u.key}`);
      if (!isFile(file)) continue;
      const r = await saveUpload(file, { kind: "extra", ownerUserId: user.id, applicationId: app.id, uploadedBy: user.id, label: u.label });
      if (!r.ok) return fail(r.error);
    }
    revalidatePath(`/me/apply/${position.code}`);
    revalidatePath("/me");

    if (intent === "draft") return done("Draft saved. You can come back and submit it before the closing date.");

    // Submission checks.
    for (const q of advert.questions) if (q.required && !answers[q.key]) errors[q.key] = "Write your answer.";
    typed.forEach((r, i) => {
      if (r.name.length < 2) errors[`ref${i}_name`] = "Enter their name.";
      if (!z.email().safeParse(r.email).success) errors[`ref${i}_email`] = "Enter a valid email.";
    });
    if (typed[0].email && typed[0].email.toLowerCase() === typed[1].email.toLowerCase()) errors.ref1_email = "Give two different people.";
    if (!(await currentCv(user.id))) errors.cv = "Upload your CV.";
    const missing: string[] = [];
    const appDocs = await db.select().from(documents).where(eq(documents.applicationId, app.id));
    for (const u of advert.extraUploads) if (u.required && !appDocs.some((d) => d.label === u.label)) missing.push(u.label);
    if (!consent) missing.push("your agreement at the end of the form");
    if (missing.length || Object.keys(errors).length) {
      return fail(missing.length ? `Before you submit, add: ${missing.join("; ")}.` : "Check the fields marked in red, then submit again.", errors);
    }

    const now = new Date().toISOString();
    const appNo = await nextAppNo(position.code, position.id);
    await db.update(applications)
      .set({ appNo, status: "applied", snapshot: await buildSnapshot(user.id), submittedAt: now, updatedAt: now })
      .where(eq(applications.id, app.id))
      ;
    await db.insert(applicationStatusHistory).values({ applicationId: app.id, fromStatus: "draft", toStatus: "applied", userId: user.id });
    await audit(user.id, "application_submitted", "application", app.id, appNo);
    await sendTemplate(
      "application_received",
      { email: user.email, userId: user.id },
      { name: user.name, position: position.title, app_no: appNo, submitted_at: `${formatDateTime(now)} PKT` },
      { applicationId: app.id, positionId: position.id },
    );
    await detectDuplicate(app.id, user.id);
    await setStage(position.id, 4, user.id, "Applications received");
    revalidatePath("/me");
    redirect(`/me/applications/${app.id}?submitted=1`);
  });
}

async function ownApplication(applicationId: number) {
  const user = await assertUser(["candidate"]);
  const row = (await db
    .select({ app: applications, position: positions, advert: adverts })
    .from(applications)
    .innerJoin(positions, eq(positions.id, applications.positionId))
    .leftJoin(adverts, eq(adverts.positionId, positions.id))
    .where(and(eq(applications.id, applicationId), eq(applications.candidateId, user.id)))
    )[0];
  if (!row) throw new Error("That application isn't yours.");
  return { user, ...row };
}

export async function withdrawApplicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const { user, app, advert } = await ownApplication(Number(str(fd, "applicationId")));
    if (!advertIsOpen(advert)) return fail("The closing date has passed, so this application can't be withdrawn here. Contact DU HR.");
    if (["withdrawn", "selected", "not_selected"].includes(app.status)) return fail("This application can't be withdrawn.");
    if (app.status === "draft") {
      await db.delete(documents).where(eq(documents.applicationId, app.id));
      await db.delete(applications).where(eq(applications.id, app.id));
      await audit(user.id, "draft_deleted", "application", app.id);
      revalidatePath("/me");
      redirect("/me");
    }
    await db.update(applications).set({ withdrawnAt: new Date().toISOString() }).where(eq(applications.id, app.id));
    await setApplicationStatus(app.id, "withdrawn", user.id, { note: "Withdrawn by the candidate" });
    revalidatePath(`/me/applications/${app.id}`);
    revalidatePath("/me");
    return done("Your application has been withdrawn.");
  });
}

/* ------------------------------------------------------------------ */
/* Documents asked for later (C9)                                      */
/* ------------------------------------------------------------------ */

export async function fulfilDocumentRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const requestId = Number(str(fd, "requestId"));
    const req = (await db.select().from(documentRequests).where(eq(documentRequests.id, requestId)))[0];
    if (!req) return fail("That request no longer exists.");
    const { user, app, position } = await ownApplication(req.applicationId);
    if (req.status !== "open") return fail("You've already uploaded this document.");
    const file = fd.get("file");
    if (!isFile(file)) return fail("Choose a file to upload.");
    const r = await saveUpload(file, { kind: "other", ownerUserId: user.id, applicationId: app.id, uploadedBy: user.id, label: req.label });
    if (!r.ok) return fail(r.error);
    await db.update(documentRequests).set({ status: "fulfilled", documentId: r.id }).where(eq(documentRequests.id, req.id));
    await audit(user.id, "document_request_fulfilled", "application", app.id, req.label);
    await emailHr(`Document uploaded: ${app.appNo}`, `${user.name} uploaded "${req.label}" for application ${app.appNo} (${position.title}).`, {
      applicationId: app.id,
      positionId: position.id,
    });
    revalidatePath(`/me/applications/${app.id}`);
    revalidatePath("/me");
    return done("Uploaded. HR has been told.");
  });
}

/* ------------------------------------------------------------------ */
/* Invitations (F3) and offers (H3)                                    */
/* ------------------------------------------------------------------ */

export async function respondToEventAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["candidate"]);
    const eventId = Number(str(fd, "eventId"));
    const intent = str(fd, "intent");
    const note = str(fd, "note").slice(0, 1000);
    const row = (await db
      .select({ event: events, app: applications, position: positions })
      .from(events)
      .innerJoin(applications, eq(applications.id, events.applicationId))
      .innerJoin(positions, eq(positions.id, events.positionId))
      .where(and(eq(events.id, eventId), eq(applications.candidateId, user.id)))
      )[0];
    if (!row) return fail("That invitation isn't yours.");
    const { event, app, position } = row;
    if (["cancelled", "completed"].includes(event.status)) return fail("This session is no longer open for replies.");
    if (event.startsAt < new Date().toISOString()) return fail("This session has already started.");
    const map = { confirm: "confirmed", decline: "declined", reschedule: "reschedule_requested" } as const;
    const status = map[intent as keyof typeof map];
    if (!status) return fail("Choose a reply.");
    if (status === "reschedule_requested" && note.length < 5) return fail("Tell HR which times suit you better.");
    await db.update(events).set({ status, candidateNote: note, updatedAt: new Date().toISOString() }).where(eq(events.id, event.id));
    await audit(user.id, `event_${status}`, "event", event.id, note);
    const session = ROUND_LABELS[event.round].toLowerCase();
    const reply = { confirmed: "confirmed", declined: "declined", reschedule_requested: "asked for another time for" }[status];
    await emailHr(
      `${user.name} ${reply} the ${session}: ${position.title}`,
      `${user.name} (${app.appNo}) ${reply} the ${session} on ${formatDateTime(event.startsAt)} PKT for ${position.title}.${note ? `\n\nTheir note: ${note}` : ""}`,
      { applicationId: app.id, positionId: position.id },
    );
    revalidatePath("/me");
    revalidatePath(`/me/applications/${app.id}`);
    return done(
      status === "confirmed"
        ? "Thanks, you're confirmed. You can add it to your calendar."
        : status === "declined"
          ? "You've declined this session. HR has been told."
          : "HR has your request and will send a new time.",
    );
  });
}

export async function respondToOfferAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const user = await assertUser(["candidate"]);
    const offerId = Number(str(fd, "offerId"));
    const intent = str(fd, "intent");
    const row = (await db
      .select({ offer: offers, app: applications, position: positions })
      .from(offers)
      .innerJoin(applications, eq(applications.id, offers.applicationId))
      .innerJoin(positions, eq(positions.id, offers.positionId))
      .where(and(eq(offers.id, offerId), eq(applications.candidateId, user.id)))
      )[0];
    if (!row) return fail("That offer isn't yours.");
    if (row.offer.status !== "sent") return fail("You've already replied to this offer.");
    if (intent !== "accept" && intent !== "decline") return fail("Choose accept or decline.");
    const status = intent === "accept" ? "accepted" : "declined";
    await db.update(offers).set({ status, respondedAt: new Date().toISOString() }).where(eq(offers.id, row.offer.id));
    await audit(user.id, `offer_${status}`, "offer", row.offer.id, row.app.appNo ?? "");
    await emailHr(`Offer ${status}: ${row.position.title}`, `${user.name} (${row.app.appNo}) has ${status} the offer for ${row.position.title}.`, {
      applicationId: row.app.id,
      positionId: row.position.id,
    });
    revalidatePath("/me");
    revalidatePath(`/me/applications/${row.app.id}`);
    return done(status === "accepted" ? "Congratulations. HR will be in touch about joining." : "You've declined the offer. Thank you for letting us know.");
  });
}
