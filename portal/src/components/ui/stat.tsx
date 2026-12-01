import Link from "next/link";
import type { ReactNode } from "react";
import { IconTile } from "./card";

export function Stat({ label, value, hint, href, icon, tone = "teal" }: { label: string; value: ReactNode; hint?: ReactNode; href?: string; icon?: ReactNode; tone?: Parameters<typeof IconTile>[0]["tone"] }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon && <IconTile tone={tone}>{icon}</IconTile>}
      </div>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </>
  );
  const cls = "block rounded-xl border border-line bg-white p-4 no-underline";
  return href ? (
    <Link href={href} className={`${cls} transition-colors duration-200 hover:border-teal`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}
