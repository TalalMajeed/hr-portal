import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white px-6 py-10 text-center">
      <span className="mx-auto mb-3 flex size-9 items-center justify-center rounded-lg bg-off text-muted">
        <Inbox className="size-4" aria-hidden />
      </span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-[55ch] text-sm text-muted">{children}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
