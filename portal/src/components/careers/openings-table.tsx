import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { closingDate, isRolling } from "@/lib/closing";
import { formatDate, relativeDays } from "@/lib/format";

export type OpeningSort = "title" | "dept" | "type" | "posted" | "closes";
export type Opening = {
  code: string;
  title: string;
  department: string;
  type: string;
  postedAt: string | null;
  closingAt: string;
};

const COLUMNS: { key: OpeningSort; label: string; className?: string }[] = [
  { key: "title", label: "Title" },
  { key: "dept", label: "Area", className: "hidden md:table-cell" },
  { key: "type", label: "Category", className: "hidden sm:table-cell" },
  { key: "posted", label: "Posted", className: "hidden lg:table-cell" },
  { key: "closes", label: "Closes" },
];

/** The title without a trailing ", Area", since the area is always shown beside or under it. */
function shortTitle(title: string, area: string) {
  const end = `, ${area}`;
  return area && title.length > end.length && title.toLowerCase().endsWith(end.toLowerCase()) ? title.slice(0, -end.length) : title;
}

/**
 * Every open position as one row, in the style of a university careers results list:
 * sortable column headings, a light fill on alternate rows, and the whole row opens the post.
 * On narrow screens the department and category move under the title instead of scrolling.
 */
export function OpeningsTable({
  rows,
  sort,
  dir,
  sortHref,
}: {
  rows: Opening[];
  sort: OpeningSort;
  dir: "asc" | "desc";
  sortHref: (key: OpeningSort, dir: "asc" | "desc") => string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <table className="w-full border-collapse text-left text-base">
        <thead className="border-b border-line bg-off text-sm text-muted">
          <tr>
            {COLUMNS.map((c) => {
              const active = c.key === sort;
              const next = active && dir === "asc" ? "desc" : "asc";
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
                  className={cn("whitespace-nowrap px-4 py-2.5 font-medium", c.className)}
                >
                  <Link
                    href={sortHref(c.key, next)}
                    scroll={false}
                    className={cn("inline-flex items-center gap-1 no-underline hover:text-teal-dark", active ? "text-ink" : "text-muted")}
                  >
                    {c.label}
                    {active && (dir === "asc" ? <ArrowUp className="size-3.5" aria-hidden /> : <ArrowDown className="size-3.5" aria-hidden />)}
                    <span className="sr-only">{active ? `, sorted ${dir === "asc" ? "ascending" : "descending"}` : ", sort"}</span>
                  </Link>
                </th>
              );
            })}
            <th className="w-10 px-2" aria-hidden />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const category = r.type === "faculty" ? "Faculty" : "Administrative";
            const title = shortTitle(r.title, r.department);
            return (
              <tr key={r.code} className="group relative border-b border-hairline last:border-b-0 even:bg-off/60 hover:bg-tint/60">
                <td className="px-4 py-3 align-top">
                  <Link href={`/careers/${r.code}`} className="font-semibold text-teal-dark no-underline after:absolute after:inset-0 group-hover:underline">
                    {title}
                    {title !== r.title && <span className="sr-only">{r.title.slice(title.length)}</span>}
                  </Link>
                  <span className="mt-0.5 block text-sm text-muted md:hidden">
                    {r.department}
                    <span className="sm:hidden"> · {category}</span>
                  </span>
                </td>
                <td className="hidden px-4 py-3 align-top text-ink md:table-cell">{r.department}</td>
                <td className="hidden px-4 py-3 align-top text-ink sm:table-cell">{category}</td>
                <td className="hidden whitespace-nowrap px-4 py-3 align-top text-ink lg:table-cell">{r.postedAt ? formatDate(r.postedAt) : "Not set"}</td>
                <td className="px-4 py-3 align-top sm:whitespace-nowrap">
                  <span className="block text-ink">{closingDate(r.closingAt)}</span>
                  {!isRolling(r.closingAt) && <span className="block text-sm text-muted">{relativeDays(r.closingAt)}</span>}
                </td>
                <td className="px-2 py-3 align-top text-muted">
                  <ChevronRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-teal-dark" aria-hidden />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
