import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

/** Page numbers to show: first, last, and the ones around the current page. 0 stands for a gap. */
function pageList(page: number, pages: number) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const list: number[] = [];
  for (let i = 1; i <= pages; i++) {
    if (keep.has(i)) list.push(i);
    else if (list[list.length - 1] !== 0) list.push(0);
  }
  return list;
}

const cell = "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg border px-2.5 text-base font-medium no-underline transition-colors duration-150";

/** Previous, page numbers and next as plain links, so it works without JavaScript. */
export function Pagination({ page, pages, hrefFor, className }: { page: number; pages: number; hrefFor: (page: number) => string; className?: string }) {
  if (pages <= 1) return null;
  const edge = (to: number, label: string, icon: "prev" | "next") =>
    to < 1 || to > pages ? (
      <span className={cn(cell, "border-line bg-off text-muted/60")} aria-disabled>
        {icon === "prev" && <ChevronLeft className="size-4" aria-hidden />}
        <span className="hidden sm:inline">{label}</span>
        {icon === "next" && <ChevronRight className="size-4" aria-hidden />}
      </span>
    ) : (
      <Link href={hrefFor(to)} className={cn(cell, "border-line bg-white text-ink hover:border-teal hover:text-teal-dark")} aria-label={`${label} page`}>
        {icon === "prev" && <ChevronLeft className="size-4" aria-hidden />}
        <span className="hidden sm:inline">{label}</span>
        {icon === "next" && <ChevronRight className="size-4" aria-hidden />}
      </Link>
    );
  return (
    <nav aria-label="Pages" className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}>
      {edge(page - 1, "Previous", "prev")}
      {pageList(page, pages).map((n, i) =>
        n === 0 ? (
          <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden>
            …
          </span>
        ) : n === page ? (
          <span key={n} className={cn(cell, "border-teal bg-teal text-white")} aria-current="page">
            {n}
          </span>
        ) : (
          <Link key={n} href={hrefFor(n)} className={cn(cell, "border-line bg-white text-ink hover:border-teal hover:text-teal-dark")} aria-label={`Page ${n}`}>
            {n}
          </Link>
        ),
      )}
      {edge(page + 1, "Next", "next")}
    </nav>
  );
}
