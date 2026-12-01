import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

/** The form side of the sign-in, registration and password pages. */
export function AuthCard({
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Room for a two-column form, such as registration. */
  wide?: boolean;
}) {
  return (
    <div className={cn("w-full", wide ? "max-w-[560px]" : "max-w-[400px]")}>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1.5 text-base text-muted">{description}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-hairline pt-4 text-center text-base text-muted [&_a]:font-semibold [&_a]:text-teal [&_a]:no-underline hover:[&_a]:underline">{footer}</div>}
    </div>
  );
}
