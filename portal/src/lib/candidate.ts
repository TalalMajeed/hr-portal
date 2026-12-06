import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PATH_HEADER, withNext } from "@/lib/return-to";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { adverts, candidateProfiles, documents, positions, users } from "@/lib/db/schema";
import { emptyProfile } from "@/lib/applications";
import { sendEmail } from "@/lib/email";

export async function getProfile(userId: number) {
  return (await db.select().from(candidateProfiles).where(eq(candidateProfiles.userId, userId)))[0] ?? emptyProfile(userId);
}

/** The candidate's own profile documents (not ones attached to a single application). */
export async function profileDocuments(userId: number) {
  return (await db
    .select()
    .from(documents)
    .where(and(eq(documents.ownerUserId, userId), isNull(documents.applicationId)))
    );
}

/** The single-file documents that belong to the personal details section. */
export const PERSONAL_FILES = [
  { kind: "photo", label: "Passport-size photograph", formats: "JPG or PNG", note: "A recent photo with a plain background. It becomes your profile picture." },
  { kind: "cnic", label: "CNIC copy", formats: "PDF, JPG or PNG", note: "Front and back in one file." },
  { kind: "cv", label: "CV", formats: "PDF, JPG or PNG", note: "Your latest CV." },
] as const;

export type ProgressItem = { key: string; label: string; detail: string; section: string; required: boolean; done: boolean };

type ProfileLike = Awaited<ReturnType<typeof getProfile>>;
type DocLike = { id: number; kind: string };

/**
 * What a complete profile needs, item by item. Candidates can't use anything else in the
 * portal until every required item is done. Experience is optional, but each job listed
 * needs its letter.
 */
export function profileProgress(user: { phone: string }, p: ProfileLike, docs: DocLike[]) {
  const has = (kind: string) => docs.some((d) => d.kind === kind);
  const ids = new Set(docs.map((d) => d.id));
  const personal = !!(user.phone && p.cnic && p.dateOfBirth && p.gender && p.domicile && p.province && p.address && p.city);
  const items: ProgressItem[] = [
    { key: "personal", label: "Personal details", detail: "Phone, CNIC, date of birth, domicile and address", section: "personal", required: true, done: personal },
    ...PERSONAL_FILES.map((f) => ({ key: f.kind, label: f.label, detail: f.formats, section: "personal", required: true, done: has(f.kind) })),
    { key: "education", label: "Qualifications", detail: "At least one, with its degree certificate (PDF, JPG or PNG)", section: "education", required: true, done: p.education.length > 0 && p.education.every((e) => !!e.docId && ids.has(e.docId)) },
    p.experience.length
      ? { key: "experience", label: "Experience letters", detail: "One for each job you list (PDF, JPG or PNG)", section: "experience", required: true, done: p.experience.every((e) => !!e.docId && ids.has(e.docId)) }
      : { key: "experience", label: "Experience", detail: "Your jobs, each with its experience letter. Leave empty if you haven't worked yet.", section: "experience", required: false, done: false },
    { key: "publications", label: "Publications", detail: "For faculty posts", section: "publications", required: false, done: p.publications.length > 0 },
    { key: "references", label: "References", detail: "People DU can contact about your work", section: "references", required: false, done: p.references.length > 0 },
  ];
  const required = items.filter((i) => i.required);
  return { items, complete: required.every((i) => i.done), done: required.filter((i) => i.done).length, total: required.length };
}

/** The candidate's progress, loaded from the database. */
export async function loadProfileProgress(user: { id: number; phone: string }) {
  return profileProgress(user, await getProfile(user.id), await profileDocuments(user.id));
}

/**
 * For every candidate page except the profile: the signed-in candidate, once their profile is
 * complete. Until then they go to the profile, carrying the page they wanted so they can come
 * straight back to it.
 */
export async function requireReadyCandidate() {
  const user = await requireUser(["candidate"]);
  if (!(await loadProfileProgress(user)).complete) {
    const path = (await headers()).get(PATH_HEADER) ?? "/me";
    redirect(path === "/me" || path.startsWith("/me?") ? "/me/profile" : withNext("/me/profile", path));
  }
  return user;
}

/** The candidate's current passport photo, for their profile picture. */
export async function profilePhotoId(userId: number) {
  const rows = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.ownerUserId, userId), eq(documents.kind, "photo"), isNull(documents.applicationId)))
    .orderBy(desc(documents.id))
    .limit(1);
  return rows[0]?.id ?? null;
}

export function advertIsOpen(a: { status: string; closingAt: string } | null | undefined) {
  return !!a && a.status === "published" && a.closingAt > new Date().toISOString();
}

/** A post by its public code, with its advert. */
export async function postByCode(code: string) {
  return (
    (await db
      .select({ position: positions, advert: adverts })
      .from(positions)
      .innerJoin(adverts, eq(adverts.positionId, positions.id))
      .where(eq(positions.code, code))
      )[0] ?? null
  );
}

/** Emails every active HR officer, for candidate replies to invitations and offers. */
export async function emailHr(subject: string, body: string, ctx: { applicationId?: number; positionId?: number } = {}) {
  const hr = (await db
    .select()
    .from(users)
    .where(and(eq(users.role, "hr"), eq(users.active, true)))
    );
  for (const u of hr) await sendEmail({ email: u.email, userId: u.id }, subject, `Dear ${u.name},\n\n${body}\n\nDU Job Portal`, ctx);
}

/** Invitations stay on the dashboard until a day after they start. */
export function invitationCutoff() {
  return new Date(Date.now() - 86_400_000).toISOString();
}
