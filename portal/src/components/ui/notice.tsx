import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "./cn";

const styles = {
  info: { box: "bg-tint/60 border-tint-line", icon: "text-teal-dark", Icon: Info },
  success: { box: "bg-success-tint border-success-line", icon: "text-success", Icon: CircleCheck },
  warning: { box: "bg-warning-tint border-warning-line", icon: "text-warning", Icon: TriangleAlert },
  error: { box: "bg-danger-tint border-danger-line", icon: "text-danger", Icon: CircleAlert },
};

export function Notice({ tone = "info", title, children, className }: { tone?: keyof typeof styles; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { box, icon, Icon } = styles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-lg border px-3.5 py-3 text-base", box, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", icon)} aria-hidden />
      <div className="min-w-0 text-ink">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title ? "mt-0.5 text-muted" : "", "[&_a]:font-medium")}>{children}</div>}
      </div>
    </div>
  );
}
