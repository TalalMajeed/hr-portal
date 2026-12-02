"use client";

import { useEffect, useRef, useState } from "react";

/**
 * React clears a form once its server action has run. Selects and checkboxes whose value
 * lives in state then show their first option again, although the state (and what was
 * saved) is still right. Put the returned ref on any element inside the form and use the
 * counter in the `key` of the fields: they are redrawn from state after every reset.
 */
export function useFormResync<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onReset = () => setTimeout(() => setVersion((v) => v + 1));
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);
  return [ref, version] as const;
}
