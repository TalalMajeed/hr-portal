import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-xl border border-line bg-white", className)}>{children}</section>;
}

/** Small tinted square that holds a box's icon. */
export function IconTile({ children, tone = "teal" }: { children: ReactNode; tone?: "teal" | "sand" | "neutral" | "warning" | "danger" | "success" }) {
  const tones = {
    teal: "bg-tint text-teal-dark",
    sand: "bg-sand-tint text-sand-text",
    neutral: "bg-off text-muted",
    warning: "bg-warning-tint text-warning",
    danger: "bg-danger-tint text-danger",
    success: "bg-success-tint text-success",
  };
  return <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4", tones[tone])}>{children}</span>;
}

/**
 * A card or table heading: the icon sits in the title line, in the title's colour, and the
 * description starts at the same left edge as the icon underneath.
 */
export function HeaderText({ title, description, icon }: { title: ReactNode; description?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-6 text-ink">
        {icon && (
          <span className="flex shrink-0 text-ink [&_svg]:size-4.5" aria-hidden>
            {icon}
          </span>
        )}
        <span className="min-w-0">{title}</span>
      </h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
    </div>
  );
}

export function CardHeader({ title, description, actions, icon }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-5 py-4">
      <HeaderText title={title} description={description} icon={icon} />
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-5 py-4", className)}>{children}</div>;
}

/** A whole-card link with a soft lift on hover. */
export function LinkCard({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "block rounded-xl border border-line bg-white p-4 text-ink no-underline transition-colors duration-200 ease-du",
        "hover:border-teal",
        className,
      )}
    >
      {children}
    </Link>
  );
}
