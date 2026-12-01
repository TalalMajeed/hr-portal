"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { FileText, Search, UserRound, X } from "lucide-react";
import { searchRecordsAction, type SearchHit } from "@/actions/navigation";
import { NavIcon } from "./icons";
import { cn } from "@/components/ui/cn";

export type SearchPage = {
  href: string;
  label: string;
  icon: string;
  description: string;
  section: string;
};

type Row = {
  key: string;
  href: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  group: string;
};

/**
 * The search popup: type to find any module you can open, plus positions and candidates
 * (staff) or your own applications (candidates). Opens with the title bar button, Cmd+K or Ctrl+K.
 */
export function SearchPalette({ pages }: { pages: SearchPage[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searched, setSearched] = useState("");
  const [active, setActive] = useState(0);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(() => {
      startTransition(async () => {
        setHits(await searchRecordsAction(query));
        setSearched(query);
      });
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const rows: Row[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageRows = pages
      .filter(
        (p) =>
          !q ||
          `${p.label} ${p.description} ${p.section}`.toLowerCase().includes(q),
      )
      .map((p) => ({
        key: `p${p.href}`,
        href: p.href,
        label: p.label,
        detail: p.description,
        icon: <NavIcon name={p.icon} />,
        group: "Pages",
      }));
    const recordRows =
      q.length >= 2
        ? hits.map((h) => ({
            key: `r${h.href}`,
            href: h.href,
            label: h.label,
            detail: h.detail,
            icon:
              h.kind === "position" ? (
                <FileText className="size-4 shrink-0" aria-hidden />
              ) : (
                <UserRound className="size-4 shrink-0" aria-hidden />
              ),
            group:
              h.kind === "position"
                ? "Positions"
                : "Candidates and applications",
          }))
        : [];
    return [...pageRows, ...recordRows];
  }, [pages, hits, query]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setHits([]);
    setSearched("");
    setActive(0);
  };
  const go = (href: string) => {
    close();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && rows[active]) {
      e.preventDefault();
      go(rows[active].href);
    }
  };

  let lastGroup = "";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink sm:hidden"
      >
        <Search className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 w-full max-w-md items-center gap-2 rounded-lg border border-line bg-off px-3 text-left text-base text-placeholder transition-colors duration-150 hover:border-[#c9ced6] hover:bg-white sm:flex"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate">
          Search pages, positions or candidates
        </span>
        <kbd className="rounded border border-line bg-white px-1.5 font-sans text-xs text-muted">
          ⌘K
        </kbd>
      </button>

      {/* Rendered on the page body: inside the blurred title bar the backdrop would only cover the bar. */}
      {open &&
        createPortal(
          <div
            className="overlay-in fixed inset-0 z-[100] flex items-start justify-center bg-ink/40 px-4 pt-[12vh]"
            onMouseDown={close}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Search"
              className="pop-in w-full max-w-xl overflow-hidden rounded-xl border border-line bg-white"
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={onKeyDown}
            >
              <div className="flex items-center gap-2 border-b border-hairline px-4">
                <Search className="size-4 shrink-0 text-muted" aria-hidden />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                    if (e.target.value.trim().length < 2) setHits([]);
                  }}
                  placeholder="Type to search, for example: positions, Ayesha, DU-2026"
                  aria-label="Search"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="search-results"
                  aria-activedescendant={
                    rows[active] ? `search-row-${active}` : undefined
                  }
                  className="h-12 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-placeholder sm:text-base"
                />
                {pending && (
                  <span className="text-sm text-muted">Searching…</span>
                )}
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close search"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>
              <ul
                id="search-results"
                role="listbox"
                className="max-h-[60vh] overflow-y-auto p-2"
              >
                {rows.length === 0 && (
                  <li className="px-3 py-6 text-center text-base text-muted">
                    {pending ||
                    (query.trim().length >= 2 && searched !== query) ? (
                      "Searching…"
                    ) : (
                      <>Nothing matches &quot;{query}&quot;.</>
                    )}
                  </li>
                )}
                {rows.map((r, i) => {
                  const header = r.group !== lastGroup ? r.group : null;
                  lastGroup = r.group;
                  return (
                    <li key={r.key} role="presentation">
                      {header && (
                        <p className="px-3 pb-1 pt-3 text-sm font-medium text-muted first:pt-1">
                          {header}
                        </p>
                      )}
                      <button
                        type="button"
                        id={`search-row-${i}`}
                        role="option"
                        aria-selected={i === active}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(r.href)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left",
                          i === active ? "bg-tint text-teal-dark" : "text-ink",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            i === active ? "bg-white" : "bg-off text-muted",
                          )}
                        >
                          {r.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-base font-medium">
                            {r.label}
                          </span>
                          <span className="block truncate text-sm text-muted">
                            {r.detail}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="border-t border-hairline px-4 py-2 text-sm text-muted">
                Use the arrow keys and Enter to open, Esc to close.
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
