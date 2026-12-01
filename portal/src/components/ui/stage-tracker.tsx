import { STAGES } from "@/lib/constants";
import { cn } from "./cn";

/** The ten recruitment stages, with the current one highlighted. */
export function StageTracker({ stage }: { stage: number }) {
  return (
    <ol aria-label={`Stage ${stage} of 10`} className="grid grid-cols-5 gap-x-1.5 gap-y-3 lg:grid-cols-10">
      {STAGES.map((s) => {
        const state = s.n < stage ? "done" : s.n === stage ? "current" : "todo";
        return (
          <li key={s.n} aria-current={state === "current" ? "step" : undefined} className="min-w-0">
            <div className={cn("h-1 rounded-full", state === "done" && "bg-teal", state === "current" && "bg-teal-dark", state === "todo" && "bg-hairline")} />
            <p className={cn("mt-1.5 truncate text-xs", state === "current" ? "font-semibold text-ink" : state === "done" ? "text-ink" : "text-muted")}>
              {s.n}. {s.short}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/** Compact "5 Shortlisting" label for tables. */
export function StageLabel({ stage }: { stage: number }) {
  const s = STAGES.find((x) => x.n === stage);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-base">
      <span className="inline-flex size-5 items-center justify-center rounded-md bg-tint text-xs font-semibold text-teal-dark tabular-nums">{stage}</span>
      {s?.name}
    </span>
  );
}
