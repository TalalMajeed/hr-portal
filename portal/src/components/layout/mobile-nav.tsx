"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import type { NavItem } from "./nav-items";
import { NavLinks } from "./nav-links";

/** The sidebar as a slide-down panel on phones and tablets. */
export function MobileNav({ items, footer }: { items: (NavItem & { match?: string[] })[]; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        className="inline-flex size-9 items-center justify-center rounded-lg text-ink hover:bg-off"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-line bg-white px-3 pb-4 pt-2">
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
          {footer && <div className="mt-3 border-t border-hairline pt-3">{footer}</div>}
        </div>
      )}
    </div>
  );
}
