import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

export type DashTab = { key: string; label: string; href: string; icon: ReactNode; count?: number };

/** The tabs on a home page: each is a link, so a tab can be bookmarked or opened from a stat box. */
export function DashTabs({ tabs, active }: { tabs: DashTab[]; active: string }) {
  return (
    <nav aria-label="Dashboard views" className="-mx-4 mt-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-5">
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 py-2.5 text-base font-medium no-underline transition-colors duration-150 [&_svg]:size-4",
                  on ? "border-teal text-ink [&_svg]:text-teal" : "border-transparent text-muted hover:border-line hover:text-ink",
                )}
              >
                {t.icon}
                {t.label}
                {t.count !== undefined && <span className={cn("rounded-md px-1.5 text-sm tabular-nums", on ? "bg-tint text-teal-dark" : "bg-off text-muted")}>{t.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
