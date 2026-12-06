import type { Metadata } from "next";
import { requireReadyCandidate } from "@/lib/candidate";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { CircleAlert, CircleCheck, ClipboardCheck, FileSignature, FlaskConical, Mail, MessageSquareText, PenLine, Presentation, UserCheck } from "lucide-react";
import { db } from "@/lib/db";
import { applications, documents } from "@/lib/db/schema";
import { getDoc } from "@/lib/positions";
import { checkEligibility } from "@/lib/eligibility";
import { advertIsOpen, getProfile, postByCode, profileDocuments } from "@/lib/candidate";
import { documentKindLabel } from "@/lib/constants";
import { formatDateTime, relativeDays } from "@/lib/format";
import { ACCEPT_ATTR } from "@/lib/uploads";
import { saveApplicationAction, startApplicationAction } from "@/actions/candidate";
import { StartDraft } from "@/components/candidate/start-draft";
import { PageHeader } from "@/components/ui/page-header";
import { IconTile } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Wizard, type WizardStep } from "@/components/ui/wizard";
import { Notice } from "@/components/ui/notice";
import { ButtonLink } from "@/components/ui/button";
import { DocumentList, STATEMENT_LABELS } from "@/components/applications/profile-view";

export const metadata: Metadata = { title: "Apply" };

const STATEMENT_HINTS: Record<string, string> = {
  letter_of_interest: "Why this post, and what you would bring to DU.",
  teaching_statement: "How you teach and what you would teach here.",
  research_statement: "Your research so far and your plans for the next five years.",
};

const STATEMENT_ICONS: Record<string, ReactNode> = {
  letter_of_interest: <Mail />,
  teaching_statement: <Presentation />,
  research_statement: <FlaskConical />,
};

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-label="Done" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-label="Missing" />}
      <span>{children}</span>
    </li>
  );
}

export default async function ApplyPage({ params }: PageProps<"/me/apply/[code]">) {
  const user = await requireReadyCandidate();
  const { code } = await params;
  const post = await postByCode(code);
  if (!post || !post.advert.publishedAt) notFound();
  const { position: p, advert: a } = post;

  const app = (await db.select().from(applications).where(and(eq(applications.positionId, p.id), eq(applications.candidateId, user.id))))[0];
  if (app && app.status !== "draft") redirect(`/me/applications/${app.id}`);

  if (!advertIsOpen(a)) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Open positions", href: "/#positions" }, { label: p.title }]} title={p.title} />
        <Notice tone="warning" title="This position is closed">
          Applications closed on {formatDateTime(a.closingAt)} PKT. <Link href="/#positions">See open positions</Link>
        </Notice>
      </>
    );
  }

  const profile = await getProfile(user.id);
  const docs = await profileDocuments(user.id);
  const docKinds = docs.map((d) => d.kind);
  const jd = await getDoc(p.id, "jd");
  const eligibility = checkEligibility(await getDoc(p.id, "criteria"), profile, docKinds);
  const unmet = eligibility.items.filter((i) => !i.met && i.mandatory);
  const extraDocs = app ? (await db.select().from(documents).where(eq(documents.applicationId, app.id))) : [];
  const answers = app?.answers ?? {};
  const isFaculty = p.type === "faculty";

  const blocked = p.eligibilityMode === "block" && unmet.length > 0;

  const steps: WizardStep[] = [
    {
      key: "ready",
      title: "Check your profile",
      description: "Your application uses your profile and documents as they are when you submit.",
      icon: <UserCheck />,
      content: (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-line p-4">
            <div className="flex items-center gap-3">
              <IconTile>
                <UserCheck />
              </IconTile>
              <h4 className="text-[15px] font-semibold text-ink">Your profile</h4>
            </div>
            <ul className="mt-3 grid gap-2 text-base">
              <Check ok={!!profile.cnic && !!profile.dateOfBirth}>Personal details</Check>
              <Check ok={profile.education.length > 0}>
                {profile.education.length} {profile.education.length === 1 ? "qualification" : "qualifications"}
              </Check>
              <Check ok={profile.experience.length > 0}>
                {profile.experience.length} {profile.experience.length === 1 ? "job" : "jobs"}
              </Check>
              {isFaculty && (
                <Check ok={profile.publications.length > 0}>
                  {profile.publications.length} {profile.publications.length === 1 ? "publication" : "publications"}
                </Check>
              )}
              {(jd?.requiredDocuments ?? []).map((k) => (
                <Check key={k} ok={docKinds.includes(k as never)}>
                  {documentKindLabel(k)}
                </Check>
              ))}
            </ul>
            <ButtonLink href="/me/profile" variant="secondary" size="sm" className="mt-4">
              <PenLine aria-hidden /> Edit my profile
            </ButtonLink>
          </section>

          <section className="rounded-xl border border-line p-4">
            <div className="flex items-center gap-3">
              <IconTile tone={unmet.length === 0 ? "success" : "warning"}>
                <ClipboardCheck />
              </IconTile>
              <h4 className="text-[15px] font-semibold text-ink">Eligibility check</h4>
            </div>
            <div className="mt-3 grid gap-3 text-base">
              {eligibility.items.length === 0 ? (
                <p className="text-muted">This post has no automatic criteria.</p>
              ) : unmet.length === 0 ? (
                <Notice tone="success">Your profile meets the mandatory criteria.</Notice>
              ) : (
                <Notice tone={blocked ? "error" : "warning"} title="Not met yet">
                  {blocked
                    ? "This post only accepts applications that meet every mandatory criterion. Update your profile if something is missing."
                    : "You can still apply, but HR will see that these criteria aren't met."}
                </Notice>
              )}
              <ul className="grid gap-2">
                {eligibility.items.map((i) => (
                  <li key={i.key} className="flex items-start gap-2">
                    {i.met ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-label="Met" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-label="Not met" />}
                    <span>
                      {i.label}
                      {!i.mandatory && <span className="text-muted"> (desirable)</span>}
                      <span className="block text-sm text-muted">{i.note}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      ),
    },
    ...(isFaculty
      ? Object.entries(STATEMENT_LABELS).map(
          ([key, label]): WizardStep => ({
            key,
            title: label.split(" / ")[0],
            description: STATEMENT_HINTS[key],
            icon: STATEMENT_ICONS[key] ?? <PenLine />,
            content: (
              <Field label={label} htmlFor={key} hint="Up to 8,000 characters. You can save a draft and finish later." required>
                <Textarea id={key} name={key} rows={10} defaultValue={answers[key] ?? ""} maxLength={8000} placeholder="Write at least a short paragraph" />
              </Field>
            ),
          }),
        )
      : []),
    ...(a.questions.length > 0 || a.extraUploads.length > 0
      ? [
          {
            key: "questions",
            title: "Questions for this post",
            description: "Extra questions and files DU asked for with this position.",
            icon: <MessageSquareText />,
            content: (
              <>
                {a.questions.map((q) => (
                  <Field key={q.key} label={q.label} htmlFor={q.key} required={q.required}>
                    <Textarea id={q.key} name={q.key} rows={3} defaultValue={answers[q.key] ?? ""} maxLength={4000} placeholder="Your answer" />
                  </Field>
                ))}
                {a.extraUploads.map((u) => {
                  const existing = extraDocs.filter((d) => d.label === u.label);
                  return (
                    <Field key={u.key} label={u.label} htmlFor={`upload_${u.key}`} required={u.required} hint="PDF, JPG or PNG">
                      {existing.length > 0 && <DocumentList docs={existing} />}
                      <Input id={`upload_${u.key}`} name={`upload_${u.key}`} type="file" accept={ACCEPT_ATTR} className="h-auto py-2" />
                    </Field>
                  );
                })}
              </>
            ),
          } satisfies WizardStep,
        ]
      : []),
    {
      key: "declaration",
      title: "Declaration",
      description: "Confirm your details are true before you submit.",
      icon: <FileSignature />,
      content: (
        <>
          <Checkbox
            name="consent"
            data-review-label="Declaration accepted"
            defaultChecked={app?.consent ?? false}
            className="rounded-xl border border-line p-4"
            label="I confirm the information in my profile is true, and I agree that Daanish University may store and process it for recruitment under its data retention policy."
          />
          <p className="text-base text-muted">
            When you submit, DU keeps a copy of your profile as it is now. Later changes to your profile won&apos;t change this application.
          </p>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Open positions", href: "/#positions" }, { label: p.title, href: `/careers/${p.code}` }, { label: "Apply" }]}
        title={`Apply: ${p.title}`}
        description={`${p.department} · closes ${formatDateTime(a.closingAt)} PKT (${relativeDays(a.closingAt)})`}
      />
      {!app && <StartDraft positionId={p.id} start={startApplicationAction} />}
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-line bg-white">
        <Wizard
          action={saveApplicationAction}
          steps={steps}
          hiddenFields={<input type="hidden" name="positionId" value={p.id} />}
          submitLabel="Submit application"
          pendingLabel="Submitting…"
          submitField={{ name: "intent", value: "submit" }}
          secondarySubmit={{ label: "Save draft", name: "intent", value: "draft", always: true }}
          reviewTitle="Review and submit"
          reviewDescription="Check your answers. After you submit you can't change this application."
        />
      </div>
    </>
  );
}
