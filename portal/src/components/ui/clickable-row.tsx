"use client";

import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "./cn";

/** Clicks on these stay with the control: buttons, links, fields and anything marked data-no-row-click. */
const INTERACTIVE = "a, button, input, select, textarea, label, summary, details, [role='button'], [data-no-row-click]";

/**
 * A table row or list item that opens `href` when clicked anywhere, with the pointer cursor.
 * The row should still hold a real link (usually its title) for keyboards and screen readers;
 * Cmd or Ctrl click opens a new tab, and selecting text doesn't navigate.
 */
export function ClickableRow({ href, as = "tr", className, children }: { href: string; as?: "tr" | "li" | "div"; className?: string; children: ReactNode }) {
  const router = useRouter();
  const onClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // Popups opened from inside the row render elsewhere, but React still bubbles their clicks here.
    if (e.defaultPrevented || !e.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
    if (window.getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };
  const Tag = as;
  return (
    <Tag onClick={onClick} className={cn("cursor-pointer", className)}>
      {children}
    </Tag>
  );
}
