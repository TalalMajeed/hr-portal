"use client";

import { useEffect, useRef } from "react";

/**
 * Records that the candidate has started this application as soon as the form opens,
 * so it shows on their dashboard as a draft even before they save anything.
 */
export function StartDraft({ positionId, start }: { positionId: number; start: (positionId: number) => Promise<void> }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void start(positionId);
  }, [positionId, start]);
  return null;
}
