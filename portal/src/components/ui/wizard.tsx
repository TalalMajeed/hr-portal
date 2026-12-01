"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Pencil } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { buttonClass } from "./button";
import { Notice } from "./notice";
import { SubmitButton } from "./submit-button";
import { useModal } from "./modal";
import { cn } from "./cn";

export type WizardStep = {
  key: string;
  title: string;
  /** One line under the step title: what this step is for. */
  description?: string;
  icon?: ReactNode;
  content: ReactNode;
};

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type ReviewGroup = { step: number; title: string; items: { label: string; value: string }[] };

function labelFor(panel: HTMLElement, el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const byFor = el.id ? panel.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : null;
  const legend = el.closest("fieldset")?.querySelector("legend")?.textContent;
  const raw = el.dataset.reviewLabel ?? (el.type === "radio" || el.type === "checkbox" ? legend : byFor) ?? byFor ?? legend ?? el.getAttribute("aria-label") ?? el.name;
  return raw.replace(/\s*\*\s*$/, "").trim();
}

/** Reads what the person entered in each step, for the review screen. */
function collect(panels: (HTMLElement | null)[], steps: WizardStep[]): ReviewGroup[] {
  return steps.map((s, i) => {
    const panel = panels[i];
    const items = new Map<string, { label: string; values: string[] }>();
    if (panel) {
      for (const el of panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) {
        if (!el.name || el.type === "hidden" || el.hasAttribute("data-review-skip")) continue;
        const input = el as HTMLInputElement;
        let value = "";
        if (el.type === "radio" || el.type === "checkbox") {
          if (!input.checked) {
            if (!items.has(el.name)) items.set(el.name, { label: labelFor(panel, el), values: [] });
            continue;
          }
          const holder = el.closest("label");
          value = el.dataset.reviewLabel ? "Yes" : holder?.querySelector("[data-choice-label]")?.textContent?.trim() || holder?.textContent?.trim() || "Yes";
        } else if (el.type === "file") {
          value = [...(input.files ?? [])].map((f) => f.name).join(", ");
        } else if (el.tagName === "SELECT") {
          const sel = el as HTMLSelectElement;
          value = sel.value ? (sel.options[sel.selectedIndex]?.text ?? "") : "";
        } else if (el.type === "password") {
          value = el.value ? "Entered" : "";
        } else {
          value = el.value.trim();
        }
        const entry = items.get(el.name) ?? { label: labelFor(panel, el), values: [] };
        if (value) entry.values.push(value);
        items.set(el.name, entry);
      }
    }
    return { step: i, title: s.title, items: [...items.values()].map((x) => ({ label: x.label, value: x.values.join(", ") })) };
  });
}

/**
 * A long form as a guided sequence: one small step at a time, a progress strip, a review of
 * everything entered, then one button to finish. Each step is validated before moving on.
 * All steps stay in one form, so the server action receives every field. Works inside a
 * popup (Modal) or on a page.
 */
export function Wizard({
  action,
  steps,
  submitLabel = "Create",
  pendingLabel = "Saving…",
  reviewTitle = "Review and confirm",
  reviewDescription = "Check the details. You can go back to change anything.",
  hiddenFields,
  secondarySubmit,
  submitField,
}: {
  action: Action;
  steps: WizardStep[];
  submitLabel?: string;
  pendingLabel?: string;
  reviewTitle?: string;
  reviewDescription?: string;
  /** Hidden inputs such as an id. */
  hiddenFields?: ReactNode;
  /** An extra submit button on the last step, for example "Save draft". Sent as name=value. With `always`, it shows on every step. */
  secondarySubmit?: { label: string; name: string; value: string; always?: boolean };
  /** A name=value sent with the main button, for actions that read which button was pressed. */
  submitField?: { name: string; value: string };
}) {
  const [state, formAction] = useActionState(action, null);
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState<ReviewGroup[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const modal = useModal();
  const reviewIndex = steps.length;
  const current = Math.min(index, reviewIndex);

  // When the server sends back a problem with one field, jump to the step that holds it.
  useEffect(() => {
    const bad = Object.keys(state?.fieldErrors ?? {})[0];
    if (!bad) return;
    const frame = requestAnimationFrame(() => {
      const at = panels.current.findIndex((p) => p?.querySelector(`[name="${bad}"]`));
      if (at >= 0) setIndex(at);
    });
    return () => cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
    if (state?.ok && modal) modal.close();
  }, [state, modal]);

  // The browser form is cleared after every submit. When the server sends back a problem,
  // put back what the person typed so they only fix the one field.
  const typed = useRef<[string, string][]>([]);
  useEffect(() => {
    if (!state || state.ok) return;
    const frame = requestAnimationFrame(() => {
      const form = formRef.current;
      if (!form) return;
      const byName = new Map<string, string[]>();
      for (const [k, v] of typed.current) byName.set(k, [...(byName.get(k) ?? []), v]);
      for (const el of form.elements) {
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || !el.name) continue;
        const values = byName.get(el.name);
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = !!values?.includes(el.value);
        else if (el instanceof HTMLInputElement && (el.type === "file" || el.type === "hidden")) continue;
        else if (values) el.value = values[0];
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 });
    const panel = panels.current[current];
    panel?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea")?.focus({ preventScroll: true });
  }, [current]);

  const validStep = (i: number) => {
    const panel = panels.current[i];
    if (!panel) return true;
    for (const el of panel.querySelectorAll<HTMLInputElement>("input, select, textarea")) {
      if (!el.checkValidity()) {
        el.reportValidity();
        return false;
      }
    }
    return true;
  };

  const goTo = (target: number) => {
    if (target > current) {
      for (let i = current; i < target; i++) {
        if (!validStep(i)) {
          setIndex(i);
          return;
        }
      }
    }
    if (target === reviewIndex) setReview(collect(panels.current, steps));
    setIndex(target);
  };

  const errorList = Object.values(state?.fieldErrors ?? {});

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={(e) => {
        typed.current = [...new FormData(e.currentTarget).entries()].filter((x): x is [string, string] => typeof x[1] === "string");
      }}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.key === "Enter" && t.tagName === "INPUT" && current < reviewIndex) {
          e.preventDefault();
          goTo(current + 1);
        }
      }}
    >
      {hiddenFields}

      {/* Progress: one thin segment per step, no labels */}
      <div className="flex gap-1 px-5 pt-4" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={steps.length + 1} aria-valuenow={current + 1}>
        {Array.from({ length: steps.length + 1 }, (_, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-200", i <= current ? "bg-teal" : "bg-hairline")} />
        ))}
      </div>

      {/* Steps */}
      <div ref={bodyRef} className="min-h-0 flex-1 px-5 py-5">
        {state?.ok && state.message && !modal && (
          <Notice tone="success" className="mb-4">
            {state.message}
          </Notice>
        )}
        {state?.error && (
          <Notice tone="error" className="mb-4">
            {state.error}
            {errorList.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {errorList.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </Notice>
        )}
        {steps.map((s, i) => (
          <section
            key={s.key}
            ref={(el) => {
              panels.current[i] = el;
            }}
            hidden={i !== current}
            aria-label={s.title}
          >
            <header className="mb-4">
              <h3 className="text-lg font-semibold text-ink">{s.title}</h3>
              {s.description && <p className="mt-0.5 text-base text-muted">{s.description}</p>}
            </header>
            <div className="grid gap-4">{s.content}</div>
          </section>
        ))}

        <section hidden={current !== reviewIndex} aria-label={reviewTitle}>
          <header className="mb-4">
            <h3 className="text-lg font-semibold text-ink">{reviewTitle}</h3>
            <p className="mt-0.5 text-base text-muted">{reviewDescription}</p>
          </header>
          <div className="grid gap-3">
            {review
              .filter((g) => g.items.length)
              .map((g) => (
                <div key={g.step} className="rounded-xl border border-line">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline bg-off/60 px-4 py-2">
                    <p className="text-sm font-semibold text-ink">{g.title}</p>
                    <button type="button" onClick={() => goTo(g.step)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-teal hover:bg-tint">
                      <Pencil className="size-3.5" aria-hidden /> Change
                    </button>
                  </div>
                  <dl className="divide-y divide-hairline">
                    {g.items.map((it) => (
                      <div key={it.label} className="grid gap-0.5 px-4 py-2 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:gap-4">
                        <dt className="text-sm text-muted">{it.label}</dt>
                        <dd className={cn("whitespace-pre-line break-words text-base", it.value ? "font-medium text-ink" : "text-muted")}>{it.value || "Not given"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
          </div>
        </section>
      </div>

      {/* Actions */}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-white px-5 py-3">
        {current === 0 ? (
          modal ? (
            <button type="button" onClick={modal.close} className={buttonClass("ghost")}>
              Cancel
            </button>
          ) : (
            <span />
          )
        ) : (
          <button type="button" onClick={() => setIndex(current - 1)} className={buttonClass("secondary")}>
            <ArrowLeft aria-hidden /> Back
          </button>
        )}
        {current < reviewIndex ? (
          <div className="flex max-w-full flex-wrap gap-2">
            {secondarySubmit?.always && (
              <SubmitButton variant="ghost" name={secondarySubmit.name} value={secondarySubmit.value} pendingText="Saving…">
                {secondarySubmit.label}
              </SubmitButton>
            )}
            <button type="button" onClick={() => goTo(current + 1)} className={buttonClass("primary")}>
              {current === reviewIndex - 1 ? "Review" : "Next"} <ArrowRight aria-hidden />
            </button>
          </div>
        ) : (
          <div className="flex max-w-full flex-wrap gap-2">
            {secondarySubmit && (
              <SubmitButton variant="secondary" name={secondarySubmit.name} value={secondarySubmit.value} pendingText="Saving…">
                {secondarySubmit.label}
              </SubmitButton>
            )}
            <SubmitButton pendingText={pendingLabel} name={submitField?.name} value={submitField?.value}>
              <Check aria-hidden /> {submitLabel}
            </SubmitButton>
          </div>
        )}
      </div>
    </form>
  );
}
