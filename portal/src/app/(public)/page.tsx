import Image from "next/image";
import { and, asc, desc, eq, gt, ilike, lte, or, sql } from "drizzle-orm";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { adverts, positions } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { OpeningsTable, type OpeningSort } from "@/components/careers/openings-table";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const SORTS: Record<OpeningSort, true> = { title: true, dept: true, type: true, posted: true, closes: true };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const dept = one(sp.dept);
  const type = one(sp.type);
  const closes = one(sp.closes);
  const sort: OpeningSort = Object.hasOwn(SORTS, one(sp.sort)) ? (one(sp.sort) as OpeningSort) : "closes";
  const dir = one(sp.dir) === "desc" ? "desc" : "asc";
  const now = new Date();
  const user = await getUser();

  const where = [eq(adverts.status, "published"), gt(adverts.closingAt, now.toISOString())];
  if (q) where.push(or(ilike(positions.title, `%${q}%`), ilike(positions.department, `%${q}%`), ilike(positions.discipline, `%${q}%`))!);
  if (dept) where.push(eq(positions.department, dept));
  if (type === "faculty" || type === "administrative") where.push(eq(positions.type, type));
  if (closes === "7" || closes === "30") where.push(lte(adverts.closingAt, new Date(now.getTime() + Number(closes) * 86_400_000).toISOString()));
  const filtered = !!(q || dept || type || closes);

  // Only areas that have an open post, so no choice leads to an empty list.
  const areas = (
    await db
      .selectDistinct({ name: positions.department })
      .from(adverts)
      .innerJoin(positions, eq(positions.id, adverts.positionId))
      .where(and(eq(adverts.status, "published"), gt(adverts.closingAt, now.toISOString())))
      .orderBy(asc(positions.department))
  ).map((r) => r.name);

  const total =
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(adverts)
        .innerJoin(positions, eq(positions.id, adverts.positionId))
        .where(and(...where))
    )[0]?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(one(sp.page), 10) || 1));
  const rows = await db
    .select({ p: positions, a: adverts })
    .from(adverts)
    .innerJoin(positions, eq(positions.id, adverts.positionId))
    .where(and(...where))
    .orderBy(
      (dir === "asc" ? asc : desc)(
        { title: positions.title, dept: positions.department, type: positions.type, posted: adverts.publishedAt, closes: adverts.closingAt }[sort],
      ),
      asc(adverts.closingAt),
      asc(positions.id),
    )
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const hrefFor = (n: number, s: OpeningSort = sort, d: "asc" | "desc" = dir) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (dept) params.set("dept", dept);
    if (type) params.set("type", type);
    if (closes) params.set("closes", closes);
    if (s !== "closes" || d !== "asc") {
      params.set("sort", s);
      params.set("dir", d);
    }
    if (n > 1) params.set("page", String(n));
    const qs = params.toString();
    return `/${qs ? `?${qs}` : ""}#positions`;
  };
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#1b2a30] text-white">
        <Image src="/campus.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[center_40%]" />
        <div className="absolute inset-0 -z-10 bg-[#0b1418]/65" aria-hidden />
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
          <h1 className="max-w-[20ch] text-4xl font-semibold tracking-tight sm:text-5xl">Work at Daanish University</h1>
          <p className="mt-4 max-w-[58ch] text-lg text-white/85">
            Join a new university built for scientific excellence and STEAM education. We are hiring founding faculty across the disciplines and the people who
            run the university behind them.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="#positions" variant="light">
              See open positions
            </ButtonLink>
            {user ? (
              <ButtonLink href={ROLE_HOME[user.role]} variant="inverse">
                My dashboard
              </ButtonLink>
            ) : (
              <ButtonLink href="/register" variant="inverse">
                Create an account
              </ButtonLink>
            )}
          </div>
        </div>
      </section>

      <section id="positions" className="scroll-mt-14 bg-off py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="sr-only">Open positions</h2>

          <form
            method="get"
            action="/#positions"
            role="search"
            className="grid gap-4 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[2fr_1.4fr_1fr_1fr_auto] lg:items-end"
          >
            {(sort !== "closes" || dir !== "asc") && (
              <>
                <input type="hidden" name="sort" value={sort} />
                <input type="hidden" name="dir" value={dir} />
              </>
            )}
            <Field label="Search" htmlFor="q">
              <Input id="q" name="q" type="search" placeholder="Title or subject" defaultValue={q} />
            </Field>
            <Field label="Area" htmlFor="dept">
              <Select id="dept" name="dept" defaultValue={dept}>
                <option value="">All areas</option>
                {areas.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Category" htmlFor="type">
              <Select id="type" name="type" defaultValue={type}>
                <option value="">All</option>
                <option value="faculty">Faculty</option>
                <option value="administrative">Administrative</option>
              </Select>
            </Field>
            <Field label="Closing" htmlFor="closes">
              <Select id="closes" name="closes" defaultValue={closes}>
                <option value="">Any date</option>
                <option value="7">Within 7 days</option>
                <option value="30">Within 30 days</option>
              </Select>
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1">
              <Button type="submit">
                <Search aria-hidden /> Search
              </Button>
              {filtered && (
                <ButtonLink href="/#positions" variant="ghost">
                  Clear
                </ButtonLink>
              )}
            </div>
          </form>

          {total > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-base text-muted" aria-live="polite">
                Results <span className="font-medium text-ink">{from}</span> to <span className="font-medium text-ink">{to}</span> of{" "}
                <span className="font-medium text-ink">{total}</span> {total === 1 ? "opening" : "openings"}
                {filtered ? " for these filters" : ""}
              </p>
              <Pagination page={page} pages={pages} hrefFor={hrefFor} />
            </div>
          )}

          {rows.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title={filtered ? "No positions match these filters" : "No open positions right now"}
                action={
                  filtered ? (
                    <ButtonLink href="/#positions" variant="secondary">
                      Show all positions
                    </ButtonLink>
                  ) : undefined
                }
              >
                {filtered ? "Try another area or a wider closing date." : "New positions are posted here first. Check back soon."}
              </EmptyState>
            </div>
          ) : (
            <div className="mt-3">
              <OpeningsTable
                rows={rows.map(({ p, a }) => ({
                  code: p.code,
                  title: p.title,
                  department: p.department,
                  type: p.type,
                  postedAt: a.publishedAt,
                  closingAt: a.closingAt,
                }))}
                sort={sort}
                dir={dir}
                sortHref={(s, d) => hrefFor(1, s, d)}
              />
            </div>
          )}

          <Pagination page={page} pages={pages} hrefFor={hrefFor} className="mt-6" />
        </div>
      </section>
    </>
  );
}
