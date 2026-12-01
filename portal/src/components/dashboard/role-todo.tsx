import type { ReactNode } from "react";
import { IconTile } from "@/components/ui/card";

type Tone = "teal" | "warning" | "sand" | "success" | "neutral" | "danger";

/** One row of a home page's "To do" list: icon, what to do, and the action right there. */
export function TodoItem({ icon, title, meta, children, tone = "teal" }: { icon: ReactNode; title: ReactNode; meta?: ReactNode; children?: ReactNode; tone?: Tone }) {
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
      <IconTile tone={tone}>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        {meta && <p className="text-sm text-muted">{meta}</p>}
        {children && <div className="mt-3">{children}</div>}
      </div>
    </li>
  );
}

export function TodoList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-hairline">{children}</ul>;
}
