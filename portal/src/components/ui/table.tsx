import type { ReactNode, ComponentProps } from "react";
import { cn } from "./cn";
import { IconTile } from "./card";

/** Scrolls sideways on narrow screens instead of squashing columns. */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-line bg-white", className)}>
      <table className="w-full border-collapse text-left text-base">{children}</table>
    </div>
  );
}

/**
 * A table that is its own box: an optional title strip, then the rows, inside one border.
 * Use this instead of putting a Table inside a Card.
 */
export function TableCard({
  title,
  description,
  icon,
  actions,
  footer,
  children,
  className,
  minWidth,
}: {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Smallest comfortable table width in px; below it the rows scroll sideways inside the box. */
  minWidth?: number;
}) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-line bg-white", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <IconTile>{icon}</IconTile>}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] font-semibold leading-6 text-ink">{title}</h2>}
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-base" style={minWidth ? { minWidth } : undefined}>
          {children}
        </table>
      </div>
      {footer && <div className="border-t border-line bg-off/50 px-4 py-2.5 text-sm text-muted">{footer}</div>}
    </section>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="border-b border-line bg-off/70 text-sm text-muted">{children}</thead>;
}

export function TH({ children, className, ...props }: ComponentProps<"th">) {
  return (
    <th scope="col" className={cn("whitespace-nowrap px-4 py-2.5 font-medium", className)} {...props}>
      {children}
    </th>
  );
}

export function TR({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn("border-b border-hairline transition-colors last:border-b-0 hover:bg-off/60", className)}>{children}</tr>;
}

export function TD({ children, className, ...props }: ComponentProps<"td">) {
  return (
    <td className={cn("px-4 py-3 align-top", className)} {...props}>
      {children}
    </td>
  );
}
