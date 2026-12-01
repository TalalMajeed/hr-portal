"use client";

import { usePathname } from "next/navigation";
import type { NavItem } from "./nav-items";
import { TabNav } from "@/components/ui/tab-nav";

/**
 * The pages of a sidebar section as tabs across the top. Shown on the section's own pages
 * only, not on detail pages that have their own tabs.
 */
export function SectionTabs({ tabs, counts = {} }: { tabs: NavItem[]; counts?: Record<string, number> }) {
  const pathname = usePathname();
  if (tabs.length < 2 || !tabs.some((t) => t.href === pathname)) return null;
  return <TabNav tabs={tabs.map((t) => ({ href: t.href, label: t.label, exact: true, count: counts[t.href] }))} />;
}
