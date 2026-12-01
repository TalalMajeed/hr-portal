import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowLeft, Banknote, CalendarClock, CircleCheck, ClipboardCheck, FileText, GraduationCap, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { applications } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { getDoc } from "@/lib/positions";
import { advertIsOpen, postByCode } from "@/lib/candidate";
import { withNext } from "@/lib/return-to";
import { documentKindLabel } from "@/lib/constants";
import { formatDateTime, relativeDays } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export async function generateMetadata({ params }: PageProps<"/careers/[code]">): Promise<Metadata> {
  const { code } = await params;
  const post = await postByCode(code);
  return { title: post ? post.position.title : "Position" };
}

function List({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="grid gap-1.5">
      {items.map((i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-teal" aria-hidden />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function PostPage({ params }: PageProps<"/careers/[code]">) {
  const { code } = await params;
  const post = await postByCode(code);
  if (!post || !post.advert.publishedAt || ["draft", "pending_approval"].includes(post.advert.status)) notFound();
  const { position: p, advert: a } = post;
  const open = advertIsOpen(a);
  const jd = await getDoc(p.id, "jd");
  const criteria = await getDoc(p.id, "criteria");
  const user = await getUser();
  const mine =
    user?.role === "candidate"
      ? (await db.select().from(applications).where(and(eq(applications.positionId, p.id), eq(applications.candidateId, user.id))))[0]
      : undefined;

  const applyHref = `/me/apply/${p.code}`;
  const applyAction = !open ? null : !user ? (
    <div className="grid gap-2.5">
      <ButtonLink href={withNext("/register", applyHref)} className="w-full">
        <UserPlus aria-hidden /> Sign up to apply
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
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge tone={p.type === "faculty" ? "teal" : "sand"}>{p.type === "faculty" ? "Faculty" : "Administrative"}</Badge>
          <Badge>{p.code}</Badge>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{p.title}</h1>
        <p className="mt-1.5 text-lg text-muted">{p.department}</p>

        {!open && (
          <Notice tone="warning" title="This position is closed" className="mt-6">
            It no longer takes applications. <Link href="/#positions">See the open positions</Link>.
          </Notice>
        )}

        {/* The summary card starts level with the first card, so both columns share a top edge. */}
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid min-w-0 gap-6">
            <Card>
              <CardHeader title="About the role" icon={<FileText />} />
              <CardBody className="grid gap-5">
                {jd?.summary && <p>{jd.summary}</p>}
                <div className="whitespace-pre-line text-base text-muted">{a.body}</div>
                {!!jd?.duties.length && (
                  <div>
                    <h2 className="mb-2 font-semibold">Duties</h2>
                    <List items={jd.duties} />
                  </div>
                )}
                {p.type === "faculty" && (p.researchArea || p.teachingAreas) && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {p.rank && (
                      <div>
                        <h2 className="font-semibold">Rank</h2>
                        <p>{p.rank}</p>
                      </div>
                    )}
                    {p.researchArea && (
                      <div>
                        <h2 className="font-semibold">Research area</h2>
                        <p>{p.researchArea}</p>
                      </div>
                    )}
                    {p.teachingAreas && (
                      <div className="sm:col-span-2">
                        <h2 className="font-semibold">Teaching areas</h2>
                        <p>{p.teachingAreas}</p>
                      </div>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>

            {jd && (
              <Card>
                <CardHeader title="Qualifications and experience" icon={<GraduationCap />} />
                <CardBody className="grid gap-5">
                  {!!jd.requiredQualifications.length && (
                    <div>
                      <h2 className="mb-2 font-semibold">Required</h2>
                      <List items={jd.requiredQualifications} />
                    </div>
                  )}
                  {!!jd.preferredQualifications.length && (
                    <div>
                      <h2 className="mb-2 font-semibold">Preferred</h2>
                      <List items={jd.preferredQualifications} />
                    </div>
                  )}
                  {jd.experience && (
                    <div>
                      <h2 className="mb-1 font-semibold">Experience</h2>
                      <p>{jd.experience}</p>
                    </div>
                  )}
                  {!!jd.skills.length && (
                    <div>
                      <h2 className="mb-2 font-semibold">Skills</h2>
                      <div className="flex flex-wrap gap-2">
                        {jd.skills.map((s) => (
                          <Badge key={s}>{s}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardBody>
              </Card>
            )}

            {!!criteria?.items.length && (
              <Card>
                <CardHeader title="Eligibility criteria" description="Mandatory criteria are checked when you submit." icon={<ClipboardCheck />} />
                <CardBody className="p-0 sm:p-0">
                  <ul className="divide-y divide-line">
                    {criteria.items.map((c) => (
                      <li key={c.key} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                        <span className="min-w-0">{c.label}</span>
                        <Badge tone={c.mandatory ? "teal" : "neutral"}>{c.mandatory ? "Mandatory" : "Desirable"}</Badge>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}
          </div>

          <aside className="lg:sticky lg:top-20">
            <Card>
              <CardHeader title="At a glance" icon={<CalendarClock />} />
              <CardBody className="grid gap-4">
                <dl className="grid gap-3 text-base">
                  <div className="flex gap-3">
                    <Banknote className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    <div>
                      <dt className="text-sm text-muted">Grade or pay scale</dt>
                      <dd className="font-semibold">{p.grade}</dd>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Users className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    <div>
                      <dt className="text-sm text-muted">Vacancies</dt>
                      <dd className="font-semibold">{p.posts}</dd>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    <div>
                      <dt className="text-sm text-muted">Closing date</dt>
                      <dd className="font-semibold">{formatDateTime(a.closingAt)} PKT</dd>
                      {open && <dd className="text-muted">Closes {relativeDays(a.closingAt)}</dd>}
                    </div>
                  </div>
                </dl>
                {!!jd?.requiredDocuments.length && (
                  <div className="border-t border-hairline pt-4">
                    <p className="text-sm text-muted">Documents you&apos;ll need</p>
                    <ul className="mt-1.5 grid gap-1.5 text-base">
                      {jd.requiredDocuments.map((d) => (
                        <li key={d} className="flex items-center gap-2">
                          <CircleCheck className="size-4 shrink-0 text-teal" aria-hidden /> {documentKindLabel(d)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {applyAction && <div className="border-t border-hairline pt-4">{applyAction}</div>}
              </CardBody>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
