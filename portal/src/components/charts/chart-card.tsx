import type { ReactNode } from "react";
import { IconTile } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";

/** The box a chart sits in: icon, title, one line saying what is plotted, an optional legend, then the chart. */
export function ChartCard({
  title,
  description,
  icon,
  legend,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  legend?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-white", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          {icon && <IconTile>{icon}</IconTile>}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-6 text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
        </div>
        {legend}
      </div>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

/** Names the series of a chart. Needed whenever there is more than one. */
export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted" aria-label="Legend">
      {items.map((it) => (
        <li key={it.name} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: it.color }} aria-hidden />
          {it.name}
        </li>
      ))}
    </ul>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-base text-muted">{children}</p>;
}
