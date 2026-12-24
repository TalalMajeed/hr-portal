import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications, documents } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { advertIsOpen, currentCv, getProfile, postByCode } from "@/lib/candidate";
import { detailsOf } from "@/lib/candidate-details";
import { closingText } from "@/lib/closing";
import { formatDateTime } from "@/lib/format";
import { ACCEPT_ATTR, maxUploadBytes } from "@/lib/uploads";
import { saveApplicationAction, startApplicationAction, uploadProfileFileAction } from "@/actions/candidate";
import { ApplyForm } from "@/components/candidate/apply-form";
import { StartDraft } from "@/components/candidate/start-draft";
import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/notice";

export const metadata: Metadata = { title: "Apply" };

export default async function ApplyPage({ params }: PageProps<"/me/apply/[code]">) {
  const user = await requireUser(["candidate"]);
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
  const cv = await currentCv(user.id);
  const extraDocs = app ? await db.select().from(documents).where(eq(documents.applicationId, app.id)) : [];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Open positions", href: "/#positions" }, { label: p.title, href: `/careers/${p.code}` }, { label: "Apply" }]}
        title={`Apply: ${p.title}`}
        description={`One page, ${closingText(a.closingAt)}. It saves as you type, so you can come back and finish later.`}
      />
      {!app && <StartDraft positionId={p.id} start={startApplicationAction} />}
      <ApplyForm
        positionId={p.id}
        action={saveApplicationAction}
        upload={uploadProfileFileAction}
        values={{ ...detailsOf(profile), name: user.name, email: user.email, phone: user.phone, answers: app?.answers ?? {}, references: profile.references, consent: app?.consent ?? false }}
        questions={a.questions}
        uploads={a.extraUploads.map((u) => ({ ...u, current: extraDocs.find((d) => d.label === u.label)?.filename ?? null }))}
        cv={cv}
        limitMb={(await maxUploadBytes()) / 1024 / 1024}
        accept={ACCEPT_ATTR}
      />
    </>
  );
}
