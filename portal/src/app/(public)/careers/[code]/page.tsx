import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowLeft, CalendarClock, CircleCheck, FileText } from "lucide-react";
import { db } from "@/lib/db";
import { applications } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { REFERENCES_NEEDED } from "@/lib/apply";
import { advertIsOpen, postByCode } from "@/lib/candidate";
import { isRolling } from "@/lib/closing";
import { withNext } from "@/lib/return-to";
import { formatDateTime, relativeDays } from "@/lib/format";
import { AdvertBody } from "@/components/careers/advert-body";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export async function generateMetadata({ params }: PageProps<"/careers/[code]">): Promise<Metadata> {
  const { code } = await params;
  const post = await postByCode(code);
  return { title: post ? post.position.title : "Position" };
}

/** The ad and the apply button, nothing else. The internal JD and criteria stay with staff. */
export default async function PostPage({ params }: PageProps<"/careers/[code]">) {
  const { code } = await params;
  const post = await postByCode(code);
  if (!post || !post.advert.publishedAt || ["draft", "pending_approval"].includes(post.advert.status)) notFound();
  const { position: p, advert: a } = post;
  const open = advertIsOpen(a);
  const user = await getUser();
  const mine =
    user?.role === "candidate"
      ? (await db.select().from(applications).where(and(eq(applications.positionId, p.id), eq(applications.candidateId, user.id))))[0]
      : undefined;
  const written = a.questions.filter((q) => q.required).length;
  const needs = [
    "Your CNIC number, education and current job",
    "Your CV",
    ...(written ? [`${written} short written ${written === 1 ? "answer" : "answers"}, typed into the form`] : []),
    ...a.extraUploads.filter((u) => u.required).map((u) => u.label),
    `${REFERENCES_NEEDED} references`,
  ];

  const applyHref = `/me/apply/${p.code}`;
  const applyAction = !open ? null : !user ? (
    <div className="grid gap-2.5">
      <ButtonLink href={withNext("/register", applyHref)} className="w-full">
        Apply now
      </ButtonLink>
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href={withNext("/login", applyHref)}>Sign in</Link>
      </p>
    </div>
  ) : user.role !== "candidate" ? (
    <p className="text-base text-muted">Staff and agency accounts can&apos;t apply. Sign in with a candidate account.</p>
  ) : mine && mine.status !== "draft" ? (
    <ButtonLink href={`/me/applications/${mine.id}`} variant="secondary" className="w-full">
      View your application
    </ButtonLink>
  ) : (
    <ButtonLink href={applyHref} className="w-full">
      {mine ? "Continue your application" : "Apply now"}
    </ButtonLink>
  );

  return (
    <div className="flex-1 bg-off">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/#positions" className="inline-flex items-center gap-1.5 text-base font-medium text-muted no-underline hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> All open positions
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{p.title}</h1>

        {!open && (
          <Notice tone="warning" title="This position is closed" className="mt-6">
            It no longer takes applications. <Link href="/#positions">See the open positions</Link>.
          </Notice>
        )}

        {/* On phones the apply card comes first, so nobody has to scroll past the ad to find it. */}
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <aside className="lg:sticky lg:top-20 lg:order-2">
            <Card>
              <CardHeader title="Apply" icon={<CalendarClock />} description={isRolling(a.closingAt) ? "Applications on a rolling basis" : `Closes ${formatDateTime(a.closingAt)} PKT${open ? ` (${relativeDays(a.closingAt)})` : ""}`} />
              <CardBody className="grid gap-4">
                <div>
                  <p className="text-sm text-muted">What you&apos;ll need</p>
                  <ul className="mt-1.5 grid gap-1.5 text-base">
                    {needs.map((n) => (
                      <li key={n} className="flex items-start gap-2">
                        <CircleCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden /> {n}
                      </li>
                    ))}
                  </ul>
                </div>
                {applyAction && <div className="border-t border-hairline pt-4">{applyAction}</div>}
              </CardBody>
            </Card>
          </aside>
          <Card className="min-w-0 lg:order-1">
            <CardHeader title="About the role" icon={<FileText />} />
            <CardBody>
              <AdvertBody text={a.body} />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
