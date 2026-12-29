import "server-only";
import { and, eq, gte, ilike, inArray, lt, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { adverts, applications, boardDecisions, candidateProfiles, events, offers, positions, users, type ApplicationStatus, type Education, type Experience, type ListStatus } from "@/lib/db/schema";
import { APPLICATION_STATUS, LIST_STATUS } from "@/lib/constants";
import { DEGREES, currentJob } from "@/lib/candidate-details";
import { isEligible } from "@/lib/eligibility";
import { formatDateTime, pktInputToIso } from "@/lib/format";
import type { SheetTable } from "@/lib/export";

export const APPLICATION_SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  name: "Name, A to Z",
  post: "Job post",
  stage: "Furthest stage first",
} as const;

export const SOURCES = { direct: "Direct", agency: "Agency", referral: "Referral" } as const;

type Source = keyof typeof SOURCES;

export type ApplicationFilters = {
  q: string;
  /** Position id, or 0 for every post. */
  post: number;
  status: ApplicationStatus | "";
  list: ListStatus | "";
  source: Source | "";
  /** Submitted from and to, as datetime-local values in PKT. */
  from: string;
  to: string;
  sort: keyof typeof APPLICATION_SORTS;
};

type Params = Record<string, string | string[] | undefined>;

const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Reads the filters from a query string. Anything unknown counts as not set. */
export function readApplicationFilters(sp: Params): ApplicationFilters {
  const one = (key: string) => (typeof sp[key] === "string" ? sp[key].trim() : "");
  const pick = <T extends object>(key: string, options: T) => (Object.hasOwn(options, one(key)) ? (one(key) as keyof T) : "");
  const dateTime = (key: string) => (DATE_TIME.test(one(key)) && !Number.isNaN(Date.parse(one(key))) ? one(key) : "");
  const post = Number(one("post"));
  const status = pick("status", APPLICATION_STATUS);
  return {
    q: one("q").slice(0, 200),
    post: Number.isInteger(post) && post > 0 && post < 2 ** 31 ? post : 0,
    status: status === "draft" ? "" : status,
    list: pick("list", LIST_STATUS),
    source: pick("source", SOURCES),
    from: dateTime("from"),
    to: dateTime("to"),
    sort: pick("sort", APPLICATION_SORTS) || "newest",
  };
}

/** The filters that are set, as a query string, so a link or download carries them along. */
export function applicationFilterQuery(f: ApplicationFilters, extra: Record<string, string> = {}) {
  const query = new URLSearchParams(extra);
  for (const [k, v] of Object.entries(f)) if (v && !(k === "sort" && v === "newest")) query.set(k, String(v));
  return query.toString();
}

type StageInput = {
  app: Pick<typeof applications.$inferSelect, "status" | "listStatus">;
  offer: Pick<typeof offers.$inferSelect, "status" | "joinedAt"> | null;
  decision: Pick<typeof boardDecisions.$inferSelect, "decision"> | null;
  completed: boolean;
};

/**
 * Where one applicant stands now, for staff. The status the candidate sees lags behind what staff have
 * already decided (lists, the Selection Board, offers), so the furthest step wins. `order` sorts by progress.
 */
export function applicantStage({ app, offer, decision, completed }: StageInput): { label: string; order: number } {
  if (app.status === "withdrawn") return { label: "Withdrawn", order: 0 };
  if (offer?.joinedAt) return { label: "Joined", order: 15 };
  if (offer?.status === "accepted") return { label: "Offer accepted", order: 14 };
  if (offer?.status === "sent") return { label: "Offer sent", order: 13 };
  if (offer?.status === "declined") return { label: "Offer declined", order: 3 };
  if (offer?.status === "withdrawn") return { label: "Offer withdrawn", order: 2 };
  if (app.status === "not_selected") return { label: "Not selected", order: 1 };
  if (app.status === "selected") return { label: "Selected", order: 12 };
  if (decision?.decision === "recommended") return { label: "Recommended by the Board", order: 11 };
  if (decision?.decision === "deferred") return { label: "Deferred by the Board", order: 10 };
  if (decision?.decision === "not_recommended") return { label: "Not recommended by the Board", order: 1 };
  if (app.status === "talk_scheduled") return completed ? { label: "Talk or second round done", order: 9 } : { label: "Talk or second round scheduled", order: 8.5 };
  if (app.status === "interview_scheduled") return completed ? { label: "Interviewed", order: 8 } : { label: "Interview scheduled", order: 7.5 };
  if (app.listStatus === "not_shortlisted") return { label: "Not shortlisted", order: 1 };
  if (app.listStatus === "reserve") return { label: "Reserve list", order: 6 };
  if (app.listStatus === "long") return { label: "Long list", order: 5.5 };
  if (app.status === "shortlisted" || app.listStatus === "short") return { label: "Shortlisted", order: 7 };
  return app.status === "under_review" ? { label: "Under review", order: 5 } : { label: "Applied", order: 4 };
}

/** Every submitted application in the posts `scope` allows (null means all), filtered and sorted. `picked` keeps only those ids. */
export async function findApplications(scope: number[] | null, f: ApplicationFilters, picked: number[] | null = null) {
  if ((scope && !scope.length) || (picked && !picked.length)) return [];
  const like = `%${f.q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db
    .select({ app: applications, position: positions, candidate: users, offer: offers, decision: boardDecisions })
    .from(applications)
    .innerJoin(positions, eq(positions.id, applications.positionId))
    .innerJoin(users, eq(users.id, applications.candidateId))
    .leftJoin(offers, eq(offers.applicationId, applications.id))
    .leftJoin(boardDecisions, and(eq(boardDecisions.applicationId, applications.id), eq(boardDecisions.positionId, applications.positionId)))
    .where(
      and(
        ne(applications.status, "draft"),
        scope ? inArray(applications.positionId, scope) : undefined,
        picked ? inArray(applications.id, picked) : undefined,
        f.post ? eq(applications.positionId, f.post) : undefined,
        f.status ? eq(applications.status, f.status) : undefined,
        f.list ? eq(applications.listStatus, f.list) : undefined,
        f.source ? eq(applications.source, f.source) : undefined,
        f.from ? gte(applications.submittedAt, pktInputToIso(f.from)) : undefined,
        // The whole of the chosen minute counts.
        f.to ? lt(applications.submittedAt, new Date(Date.parse(pktInputToIso(f.to)) + 60_000).toISOString()) : undefined,
        f.q ? or(ilike(users.name, like), ilike(users.email, like), ilike(applications.appNo, like)) : undefined,
      ),
    );
  const ids = rows.map((r) => r.app.id);
  const done = ids.length
    ? await db
        .select({ applicationId: events.applicationId, round: events.round })
        .from(events)
        .where(and(inArray(events.applicationId, ids), eq(events.status, "completed")))
    : [];
  const interviewed = new Set(done.filter((e) => e.round === "interview").map((e) => e.applicationId));
  const talked = new Set(done.filter((e) => e.round !== "interview").map((e) => e.applicationId));

  const newest = (a: (typeof rows)[number], b: (typeof rows)[number]) => (b.app.submittedAt ?? "").localeCompare(a.app.submittedAt ?? "") || b.app.id - a.app.id;
  return rows
    .map((r) => ({ ...r, stage: applicantStage({ ...r, completed: (r.app.status === "talk_scheduled" ? talked : interviewed).has(r.app.id) }) }))
    .sort((a, b) => {
      switch (f.sort) {
        case "oldest":
          return newest(b, a);
        case "name":
          return a.candidate.name.localeCompare(b.candidate.name) || newest(a, b);
        case "post":
          return a.position.code.localeCompare(b.position.code) || newest(a, b);
        case "stage":
          return b.stage.order - a.stage.order || newest(a, b);
        default:
          return newest(a, b);
      }
    });
}

function degreeText(e: Education | undefined) {
  if (!e) return "";
  const named = DEGREES.some((d) => d.label === e.degree) ? "" : e.degree;
  return [named, e.institution, [e.startYear, e.year].filter(Boolean).join(" to ")].filter(Boolean).join(", ");
}

/** "Lecturer, Punjab University (2015 to 2018)" */
function jobText(e: Experience) {
  const years = [e.from, e.to].map((d) => d?.slice(0, 4)).filter(Boolean).join(" to ");
  return [e.designation, e.employer].filter(Boolean).join(", ") + (years && ` (${years})`);
}

/** The Applicant Data workbook: one row per application, in plain columns, with the stage each applicant is at and their written answers. */
export async function applicantDataSheet(scope: number[] | null, f: ApplicationFilters, picked: number[] | null = null): Promise<SheetTable> {
  const rows = await findApplications(scope, f, picked);
  const people = [...new Set(rows.map((r) => r.app.candidateId))];
  const profiles = new Map(
    (people.length ? await db.select().from(candidateProfiles).where(inArray(candidateProfiles.userId, people)) : []).map((p) => [p.userId, p]),
  );
  const agencies = new Map((await db.select({ id: users.id, name: users.name, organisation: users.organisation }).from(users).where(eq(users.role, "agency"))).map((a) => [a.id, a.organisation || a.name]));
  const post = f.post ? (await db.select({ id: positions.id, code: positions.code, title: positions.title }).from(positions).where(eq(positions.id, f.post)))[0] : undefined;
  const filters = [
    picked && "Selected applications only",
    post && (!scope || scope.includes(post.id)) && `Post: ${post.code} ${post.title}`,
    f.status && `Status: ${APPLICATION_STATUS[f.status].label}`,
    f.list && `List: ${LIST_STATUS[f.list].label}`,
    f.source && `Source: ${SOURCES[f.source]}`,
    f.from && `Submitted from ${formatDateTime(pktInputToIso(f.from))} PKT`,
    f.to && `Submitted to ${formatDateTime(pktInputToIso(f.to))} PKT`,
    f.q && `Search: ${f.q}`,
  ].filter(Boolean);

  // Each ad has its own written questions, so the columns are numbered and each cell holds the question with its answer.
  const postIds = [...new Set(rows.map((r) => r.position.id))];
  const ads = postIds.length ? await db.select({ positionId: adverts.positionId, questions: adverts.questions }).from(adverts).where(inArray(adverts.positionId, postIds)) : [];
  const asked = new Map(ads.map((ad) => [ad.positionId, ad.questions]));
  const questions = Array.from({ length: Math.max(0, ...ads.map((ad) => ad.questions.length)) }, (_, i) => `Question ${String(i + 1).padStart(2, "0")}`);

  // C8: the details as they were when the application was sent in.
  const profileOf = (app: (typeof rows)[number]["app"]) => app.snapshot?.profile ?? profiles.get(app.candidateId);
  // Only older and agency applications list earlier jobs; the short form asks for the current one.
  const hasHistory = rows.some((r) => profileOf(r.app)?.experience?.some((e) => !e.current));

  // The post, the person, their work and education come first, so the answers are read with that background.
  const background = [
    "Application no.",
    "Name",
    "Current stage",
    "Status shown to applicant",
    "List",
    "Post code",
    "Job post",
    "Department",
    "Submitted (PKT)",
    "Source",
    "Eligibility",
    "Email",
    "Phone",
    "Father's name",
    "CNIC or passport",
    "Field",
    "Current position",
    "Current employer",
    ...(hasHistory ? ["Previous jobs"] : []),
    ...DEGREES.map((d) => d.label),
  ];

  return {
    title: "Applicant Data",
    description: `${rows.length} ${rows.length === 1 ? "application" : "applications"}. ${filters.length ? filters.join("; ") : scope ? "Every post you lead" : "Every post"}. Downloaded ${formatDateTime(new Date())} PKT.`,
    columns: [...background, ...questions],
    longText: questions.map((_, i) => background.length + i),
    autoFilter: true,
    // The application number and name stay in view while reading the answers.
    freezeColumns: 2,
    rows: rows.map(({ app, position, candidate, stage }) => {
      const p = profileOf(app);
      const job = currentJob(p?.experience ?? []);
      return [
        app.appNo ?? "",
        candidate.name,
        stage.label,
        APPLICATION_STATUS[app.status].label,
        LIST_STATUS[app.listStatus].label,
        position.code,
        position.title,
        position.department,
        app.submittedAt ? new Date(app.submittedAt) : "",
        app.source === "agency" ? `Agency: ${agencies.get(app.agencyId ?? 0) ?? "not recorded"}` : SOURCES[app.source],
        isEligible(app) ? "Meets criteria" : "Does not meet",
        candidate.email.endsWith("@placeholder.local") ? "" : candidate.email,
        candidate.phone,
        p?.fatherName ?? "",
        p?.cnic || p?.passport || "",
        p?.field ?? "",
        job?.designation ?? (p?.notWorking ? "Not working" : ""),
        job?.employer ?? "",
        ...(hasHistory ? [(p?.experience ?? []).filter((e) => !e.current).map(jobText).join("; ")] : []),
        ...DEGREES.map((d) => degreeText(p?.education?.find((e) => e.level === d.level))),
        ...questions.map((_, i) => {
          const q = asked.get(position.id)?.[i];
          return q ? { heading: q.label, text: (app.answers[q.key] ?? "").replace(/\r\n?/g, "\n").trim() || "Not answered" } : "";
        }),
      ];
    }),
  };
}
