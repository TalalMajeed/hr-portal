import { FileText } from "lucide-react";
import type { AdvertQuestion, ProfileSnapshot } from "@/lib/db/schema";
import { degreeLabel, documentKindLabel } from "@/lib/constants";
import { formatShortDate } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Detail, DetailGrid } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";

const PUB_STATUS = { published: "Published", accepted: "Accepted", under_review: "Under review" } as const;
const ARTICLE_TYPE = { original_research: "Original research", review: "Review", book_chapter: "Book chapter" } as const;

/** Statements that applications sent before the short form carry. */
const STATEMENT_LABELS: Record<string, string> = {
  letter_of_interest: "Letter of interest",
  teaching_statement: "Teaching statement / vision statement",
  research_statement: "Research statement",
};

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/**
 * Shows a candidate's application as submitted (C8: the frozen snapshot), or a live profile.
 * Used by HR, reviewers, panel members, the Selection Board, agencies and the candidate.
 */
export function ProfileView({
  snapshot,
  answers,
  questions = [],
  showPersonal = true,
  showIdNumber = true,
}: {
  snapshot: ProfileSnapshot;
  answers?: Record<string, string>;
  questions?: AdvertQuestion[];
  showPersonal?: boolean;
  /** Off for reviewers and panel members, who don't need a CNIC or passport number. */
  showIdNumber?: boolean;
}) {
  const p = snapshot.profile;
  // Older applications carry a full profile; new ones only what DU asks for. Show what is there.
  const details = [
    ["Name", snapshot.name],
    ["Father's name", p.fatherName],
    ["Email", snapshot.email.endsWith("@placeholder.local") ? "" : snapshot.email],
    ["Mobile", snapshot.phone],
    ["CNIC", showIdNumber ? p.cnic : ""],
    ["Passport number", showIdNumber ? p.passport : ""],
    ["Field or discipline", p.field],
    ["Date of birth", p.dateOfBirth ? formatShortDate(p.dateOfBirth) : ""],
    ["Gender", p.gender],
    ["Domicile", p.domicile],
    ["Province", p.province],
    ["City and country", p.city ? [p.city, p.country].filter(Boolean).join(", ") : ""],
    ["Research interests", p.researchInterests],
  ].filter(([, value]) => value);
  const statementKeys = Object.keys(STATEMENT_LABELS).filter((k) => answers?.[k]);
  return (
    <div className="grid gap-6">
      {showPersonal && (
        <Card>
          <CardHeader title="Personal information" />
          <CardBody>
            <DetailGrid>
              {details.map(([label, value]) => (
                <Detail key={label} label={label}>
                  {value}
                </Detail>
              ))}
            </DetailGrid>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title={snapshot.documents.length === 1 && snapshot.documents[0].kind === "cv" ? "CV" : "Documents"} />
        <CardBody>
          <DocumentList docs={snapshot.documents} />
        </CardBody>
      </Card>

      {p.education.length > 0 && (
        <Card>
          <CardHeader title="Education" description={!showPersonal && p.field ? `Field or discipline: ${p.field}` : undefined} />
          <CardBody className="p-0 sm:p-0">
            <ul className="divide-y divide-line">
              {p.education.map((e, i) => (
                <li key={i} className="px-5 py-4 sm:px-6">
                  <p className="font-semibold">{e.degree}</p>
                  <p className="text-base text-muted">
                    {e.startYear ? `${e.institution} · ${e.startYear} to ${e.year}` : [e.institution, e.year, degreeLabel(e.level)].filter(Boolean).join(" · ")}
                    {e.grade ? ` · Grade ${e.grade}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {p.notWorking && !p.experience.length && (
        <Card>
          <CardHeader title="Current job" />
          <CardBody>Not working at the moment.</CardBody>
        </Card>
      )}

      {p.experience.length > 0 && (
        <Card>
          <CardHeader title={p.experience.length === 1 && p.experience[0].current ? "Current job" : "Experience"} />
          <CardBody className="p-0 sm:p-0">
            <ul className="divide-y divide-line">
              {p.experience.map((e, i) => (
                <li key={i} className="px-5 py-4 sm:px-6">
                  <p className="font-semibold">
                    {[e.designation, e.employer].filter(Boolean).join(", ")}
                  </p>
                  <p className="text-base text-muted">
                    {formatShortDate(e.from)} to {e.current || !e.to ? "present" : formatShortDate(e.to)}
                  </p>
                  {e.duties && <p className="mt-1 text-base">{e.duties}</p>}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {p.publications.length > 0 && (
        <Card>
          <CardHeader title="Research and publications" description={`${p.publications.length} entered`} />
          <CardBody className="p-0 sm:p-0">
            <ul className="divide-y divide-line">
              {p.publications.map((pub, i) => (
                <li key={i} className="px-5 py-4 sm:px-6">
                  <p className="font-semibold">{pub.title}</p>
                  <p className="text-base text-muted">
                    {pub.journal}, {pub.year}
                  </p>
                  <p className="mt-1 text-base">{pub.authors}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge tone={pub.status === "published" ? "success" : "warning"}>{PUB_STATUS[pub.status]}</Badge>
                    <Badge tone="teal">{ordinal(pub.authorPosition)} author</Badge>
                    <Badge>{ARTICLE_TYPE[pub.articleType]}</Badge>
                    {pub.quartile && <Badge tone="sand">{pub.quartile}</Badge>}
                    {pub.doi && (
                      <a className="text-base" href={pub.doi.startsWith("http") ? pub.doi : `https://doi.org/${pub.doi}`} target="_blank" rel="noreferrer">
                        {pub.doi}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {(statementKeys.length > 0 || questions.length > 0) && (
        <Card>
          <CardHeader title="Written answers" />
          <CardBody className="grid gap-5">
            {statementKeys.map((k) => (
              <div key={k}>
                <p className="text-sm text-muted">{STATEMENT_LABELS[k]}</p>
                <p className="mt-1 max-w-[75ch] whitespace-pre-line leading-relaxed">{answers?.[k]}</p>
              </div>
            ))}
            {questions.map((q) => (
              <div key={q.key}>
                <p className="text-sm text-muted">{q.label}</p>
                <p className="mt-1 max-w-[75ch] whitespace-pre-line leading-relaxed">{answers?.[q.key] || <span className="text-muted">Not answered</span>}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {p.references.length > 0 && (
        <Card>
          <CardHeader title="References" />
          <CardBody>
            <ul className="grid gap-4 sm:grid-cols-2">
              {p.references.map((r, i) => (
                <li key={i}>
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-base text-muted">
                    {[r.designation, r.organisation].filter(Boolean).join(", ")}
                  </p>
                  <p className="text-base">{[r.email, r.phone].filter(Boolean).join(" · ")}</p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

    </div>
  );
}

export function DocumentList({ docs }: { docs: { id: number; kind: string; filename: string; label?: string }[] }) {
  if (!docs.length) return <p className="text-muted">No documents.</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {docs.map((d) => (
        <li key={d.id}>
          <a
            href={`/api/files/${d.id}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 no-underline transition-colors duration-150 hover:border-teal hover:bg-tint"
          >
            <FileText className="size-5 shrink-0 text-teal" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold text-ink">{d.label || documentKindLabel(d.kind)}</span>
              <span className="block truncate text-sm text-muted">{d.filename}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
