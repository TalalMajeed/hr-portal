"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { cn } from "./cn";

export type SaveState = { status: "idle" | "waiting" | "saving" | "saved" | "error"; message?: string; fieldErrors?: Record<string, string> };

/**
 * Saves a form while people type: a short pause after the last change, or leaving a field,
 * sends it. Saves never overlap; a change made during a save is sent straight after.
 * The server action is called directly rather than as the form's action, so React doesn't
 * clear the form after each save.
 */
export function useAutosave(save: () => Promise<ActionState> | null, delay = 900) {
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const run = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (running.current) {
      again.current = true;
      return;
    }
    const pending = saveRef.current();
    if (!pending) {
      setState((s) => (s.status === "waiting" ? { status: "idle" } : s));
      return;
    }
    running.current = true;
    setState((s) => ({ ...s, status: "saving" }));
    try {
      const r = await pending;
      setState(r?.ok ? { status: "saved", message: r.message } : { status: "error", message: r?.error ?? "Couldn't save.", fieldErrors: r?.fieldErrors });
    } catch {
      setState({ status: "error", message: "Couldn't save. Check your connection; we'll try again on your next change." });
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        void runRef.current();
      }
    }
  }, []);
  // The follow-up save goes through a ref, so run doesn't call itself.
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setState((s) => (s.status === "saving" ? s : { ...s, status: "waiting" }));
    timer.current = setTimeout(() => void run(), delay);
  }, [delay, run]);

  // Send anything still waiting when the person leaves the page.
  useEffect(() => {
    const onHide = () => {
      if (timer.current) void run();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [run]);

  return { state, schedule, flush: run, setState };
}

/**
 * Saving happens in the background with nothing on screen. This line appears only when a save
 * fails, or when `idle` explains why something isn't saved yet (a row still missing a field).
 */
export function SaveStatus({ state, idle, className }: { state: SaveState; idle?: string; className?: string }) {
  const error = state.status === "error";
  if (!error && !idle) return null;
  return (
    <p role="status" aria-live="polite" className={cn("flex items-center gap-1.5 text-sm", error ? "text-danger" : "text-muted", className)}>
      {error ? (
        <>
          <CircleAlert className="size-4 shrink-0" aria-hidden /> {state.message}
        </>
      ) : (
        idle
      )}
    </p>
  );
}
