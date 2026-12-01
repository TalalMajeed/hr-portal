"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { buttonClass } from "./button";
import { cn } from "./cn";

export type StepSection = {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Shows a tick on the step, for example when that part is filled in. */
  done?: boolean;
  /** A short status beside the label, such as "3 added". */
  hint?: string;
  content: ReactNode;
};

/**
 * A long page as steps: one section on screen at a time, with a step list to jump between
 * them and Back / Next underneath. Each section keeps its own save button. The open section
 * is kept in the URL hash, so links and refreshes return to the same step.
 */
export function StepSections({ sections, nextLabel = "Next" }: { sections: StepSection[]; nextLabel?: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const fromHash = () => {
      const i = sections.findIndex((s) => `#${s.id}` === window.location.hash);
      if (i >= 0) setActive(i);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [sections]);

  const go = (i: number) => {
    setActive(i);
    history.replaceState(null, "", `#${sections[i].id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Steps" className="lg:sticky lg:top-20 lg:self-start">
        <ol className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1.5 lg:flex-col">
          {sections.map((s, i) => {
            const current = i === active;
            return (
              <li key={s.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-base transition-colors duration-150",
                    current ? "bg-tint font-medium text-teal-dark" : "text-muted hover:bg-off hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold [&_svg]:size-3.5",
                      s.done ? "bg-teal text-white" : current ? "bg-white text-teal-dark ring-1 ring-teal" : "bg-off text-muted",
                    )}
                  >
                    {s.done ? <Check /> : (s.icon ?? i + 1)}
                  </span>
                  <span className="min-w-0">
                    <span className="block whitespace-nowrap lg:whitespace-normal">{s.label}</span>
                    {s.hint && <span className="hidden text-sm font-normal text-muted lg:block">{s.hint}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="min-w-0">
        {sections.map((s, i) => (
          <div key={s.id} id={s.id} hidden={i !== active} className="scroll-mt-24">
            {s.content}
          </div>
        ))}
        <div className="mt-4 flex items-center justify-between gap-2">
          {active > 0 ? (
            <button type="button" onClick={() => go(active - 1)} className={buttonClass("secondary")}>
              <ArrowLeft aria-hidden /> {sections[active - 1].label}
            </button>
          ) : (
            <span />
          )}
          {active < sections.length - 1 && (
            <button type="button" onClick={() => go(active + 1)} className={buttonClass("secondary")}>
              {nextLabel}: {sections[active + 1].label} <ArrowRight aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
