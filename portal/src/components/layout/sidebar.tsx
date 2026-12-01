"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SIDEBAR_COOKIE, type NavSection } from "./nav-items";
import { NavIcon } from "./icons";
import { cn } from "@/components/ui/cn";

type Props = {
  sections: NavSection[];
  homeHref: string;
  user: { name: string; roleLabel: string; initials: string };
  initialCollapsed: boolean;
  signOut: () => Promise<void>;
};

function isActive(pathname: string, s: NavSection) {
  if (s.exact) return pathname === s.href;
  return s.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Desktop sidebar. Collapses to an icon rail; the choice is kept in a cookie so the server renders it the same way. */
export function Sidebar({ sections, homeHref, user, initialCollapsed, signOut }: Props) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const pathname = usePathname();
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  };
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-white transition-[width] duration-200 ease-du lg:flex no-print",
        collapsed ? "w-[60px]" : "w-60",
      )}
    >
      <div className={cn("flex h-14 items-center", collapsed ? "justify-center px-2" : "justify-between pl-4 pr-2")}>
        {collapsed ? (
          <button type="button" onClick={toggle} aria-label="Expand sidebar" title="Expand sidebar" className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink">
            <ToggleIcon className="size-[18px]" />
          </button>
        ) : (
          <>
            <Link href={homeHref} className="flex items-center no-underline" aria-label="Daanish University, home">
              <Image src="/du-logo.png" alt="Daanish University" width={1057} height={367} priority className="h-8 w-auto" />
            </Link>
            <button type="button" onClick={toggle} aria-label="Collapse sidebar" title="Collapse sidebar" className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink">
              <ToggleIcon className="size-4" />
            </button>
          </>
        )}
      </div>

      <nav aria-label="Main" className={cn("flex-1 overflow-y-auto py-2", collapsed ? "px-2" : "px-3")}>
        <ul className="flex flex-col gap-px">
          {sections.map((s) => {
            const active = isActive(pathname, s);
            return (
              <li key={s.key}>
                <Link
                  href={s.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? s.label : undefined}
                  title={collapsed ? s.label : undefined}
                  className={cn(
                    "flex h-9 items-center rounded-lg text-base font-medium no-underline transition-colors duration-150",
                    collapsed ? "justify-center" : "gap-2.5 px-2.5",
                    active ? "bg-tint text-teal-dark" : "text-muted hover:bg-off hover:text-ink",
                  )}
                >
                  <NavIcon name={s.icon} />
                  {!collapsed && <span className="truncate">{s.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={cn("border-t border-hairline py-3", collapsed ? "flex flex-col items-center gap-2 px-2" : "px-3")}>
        <div className={cn("flex items-center", collapsed ? "flex-col gap-2" : "justify-between gap-2")}>
          <Link href="/account" className="flex min-w-0 items-center gap-2.5 rounded-lg no-underline" title={collapsed ? `${user.name}, ${user.roleLabel}` : undefined}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-semibold text-teal-dark" aria-hidden>
              {user.initials}
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-base font-medium text-ink">{user.name}</span>
                <span className="block truncate text-sm text-muted">{user.roleLabel}</span>
              </span>
            )}
          </Link>
          <form action={signOut}>
            <button type="submit" className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink" aria-label="Sign out" title="Sign out">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
