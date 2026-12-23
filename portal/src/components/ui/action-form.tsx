"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";
import { Notice } from "./notice";
import { useModal } from "./modal";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * Wraps a server action: shows its error or success message above the fields,
 * and moves focus to the message so screen readers and keyboards land on it.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  showSuccess = true,
  closeOnSuccess,
  keepValues,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  showSuccess?: boolean;
  /** Inside a popup: close it once the action succeeds. */
  closeOnSuccess?: boolean;
  /** Put back what the person typed when the action fails, so a mistake never empties a long form. */
  keepValues?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const msgRef = useRef<HTMLDivElement>(null);
  const modal = useModal();
  // What each dropdown held when the form was sent. React clears a form after its action
  // runs, and a dropdown then falls back to the option it had when the page first loaded,
  // not the one just saved. Putting the sent value back keeps the screen and the record in step.
  const sent = useRef<Map<HTMLSelectElement, string>>(new Map());
  const typed = useRef<Map<HTMLInputElement | HTMLTextAreaElement, string>>(new Map());

  useEffect(() => {
    if (!state) return;
    if (state.ok && resetOnSuccess) formRef.current?.reset();
    if (state.ok && closeOnSuccess && modal) {
      modal.close();
      return;
    }
    if (state.error || (state.ok && showSuccess && state.message)) msgRef.current?.focus();
  }, [state, resetOnSuccess, showSuccess, closeOnSuccess, modal]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className}
      noValidate={false}
      onSubmit={(e) => {
        sent.current = new Map([...e.currentTarget.querySelectorAll("select")].map((el) => [el, el.value]));
        if (keepValues) {
          const fields = e.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=file], [type=checkbox], [type=radio], [type=hidden]), textarea");
          typed.current = new Map([...fields].map((el) => [el, el.value]));
        }
      }}
      onReset={() => {
        if (resetOnSuccess) return;
        const values = sent.current;
        const text = typed.current;
        setTimeout(() => {
          for (const [el, value] of text) if (el.isConnected) el.value = value;
          for (const [el, value] of values) {
            if (!el.isConnected) continue;
            for (const option of el.options) option.defaultSelected = option.value === value;
            el.value = value;
          }
        });
      }}
    >
      {/* Spans every column when the form is a grid, so the message never squeezes a field. */}
      <div ref={msgRef} tabIndex={-1} className="col-span-full outline-none empty:hidden">
        {state?.error && (
          <Notice tone="error" className="mb-4">
            {state.error}
          </Notice>
        )}
        {state?.ok && showSuccess && state.message && (
          <Notice tone="success" className="mb-4">
            {state.message}
          </Notice>
        )}
      </div>
      {children}
    </form>
  );
}
