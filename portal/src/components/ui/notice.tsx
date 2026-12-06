import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "./cn";

const styles = {
  info: { box: "bg-tint/60 border-tint-line", icon: "text-teal-dark", Icon: Info },
  success: { box: "bg-success-tint border-success-line", icon: "text-success", Icon: CircleCheck },
  warning: { box: "bg-warning-tint border-warning-line", icon: "text-warning", Icon: TriangleAlert },
  error: { box: "bg-danger-tint border-danger-line", icon: "text-danger", Icon: CircleAlert },
};

/**
 * A message box. With a title, the icon sits in the title line and the text below starts at
 * the same left edge as the icon, like card headings; without one, the icon leads the text.
 */
export function Notice({ tone = "info", title, children, className }: { tone?: keyof typeof styles; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { box, icon, Icon } = styles[tone];
  const mark = <Icon className={cn("size-4 shrink-0", icon)} aria-hidden />;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-lg border px-3.5 py-3 text-base text-ink", box, className)}>
      {title ? (
        <>
          <p className="flex items-center gap-2 font-medium">
            {mark}
            <span className="min-w-0">{title}</span>
          </p>
          {children && <div className="mt-0.5 text-muted [&_a]:font-medium">{children}</div>}
        </>
      ) : (
        <div className="flex gap-2.5">
          <span className="mt-0.5 flex">{mark}</span>
          <div className="min-w-0 [&_a]:font-medium">{children}</div>
        </div>
      )}
    </div>
  );
}
