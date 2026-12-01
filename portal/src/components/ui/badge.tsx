import type { ReactNode } from "react";
import type { Tone } from "@/lib/constants";
import { cn } from "./cn";

const tones: Record<Tone, string> = {
  teal: "bg-tint text-teal-dark ring-tint-line",
  success: "bg-success-tint text-success ring-success-line",
  warning: "bg-warning-tint text-warning ring-warning-line",
  danger: "bg-danger-tint text-danger ring-danger-line",
  neutral: "bg-off text-muted ring-line",
  sand: "bg-sand-tint text-sand-text ring-sand-line",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}
