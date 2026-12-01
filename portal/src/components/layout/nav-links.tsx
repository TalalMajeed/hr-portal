"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./nav-items";
import { NavIcon } from "./icons";
import { cn } from "@/components/ui/cn";

/** Flat list of links, used by the mobile menu. */
export function NavLinks({ items, onNavigate }: { items: (NavItem & { match?: string[] })[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-px">
      {items.map((item) => {
        const paths = item.match ?? [item.href];
        const active = item.exact ? pathname === item.href : paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-base font-medium no-underline transition-colors duration-150",
                active ? "bg-tint text-teal-dark" : "text-muted hover:bg-off hover:text-ink",
              )}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
