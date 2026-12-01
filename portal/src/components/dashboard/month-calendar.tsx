import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

export type CalendarEvent = {
  id: string;
  /** Day in PKT as YYYY-MM-DD. */
  day: string;
  /** Time in PKT such as "10:30", or empty for an all-day note such as a closing date. */
  time?: string;
  title: string;
  href: string;
  tone?: "teal" | "sand" | "warning" | "neutral";
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TONES = {
  teal: "bg-tint text-teal-dark hover:bg-teal hover:text-white",
  sand: "bg-sand-tint text-sand-text hover:bg-sand-text hover:text-white",
  warning: "bg-warning-tint text-warning hover:bg-warning hover:text-white",
  neutral: "bg-off text-muted hover:bg-line hover:text-ink",
};
const DOTS = { teal: "bg-teal", sand: "bg-sand-text", warning: "bg-warning", neutral: "bg-muted" };

const pad = (n: number) => String(n).padStart(2, "0");
const key = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** The Monday-to-Sunday weeks that cover a month (YYYY-MM), as YYYY-MM-DD keys. */
export function monthGrid(month: string) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const days: string[] = [];
  const d = new Date(start);
  while (days.length < 42) {
    days.push(key(d));
    d.setUTCDate(d.getUTCDate() + 1);
    if (days.length % 7 === 0 && (d.getUTCMonth() !== m - 1 || d.getUTCFullYear() !== y) && days.length >= 28) break;
  }
  return days;
}

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/**
 * A month at a glance: sessions and deadlines on their day, each one a link.
 * On phones the days show dots; the list beside or under the calendar carries the detail.
 */
export function MonthCalendar({
  month,
  today,
  events,
  hrefForMonth,
  hrefForDay,
}: {
  month: string;
  today: string;
  events: CalendarEvent[];
  hrefForMonth: (month: string) => string;
  hrefForDay: (day: string) => string;
}) {
  const days = monthGrid(month);
  const [y, m] = month.split("-").map(Number);
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <div className="flex items-center gap-1.5">
          {month !== today.slice(0, 7) && (
            <Link href={hrefForMonth(today.slice(0, 7))} className={buttonClass("ghost", "sm")}>
              Today
            </Link>
          )}
          <Link href={hrefForMonth(shiftMonth(month, -1))} className={buttonClass("secondary", "sm")} aria-label="Previous month">
            <ChevronLeft aria-hidden />
          </Link>
          <Link href={hrefForMonth(shiftMonth(month, 1))} className={buttonClass("secondary", "sm")} aria-label="Next month">
            <ChevronRight aria-hidden />
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b border-line bg-off/70 text-center text-sm font-medium text-muted">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-1 py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const list = (byDay.get(day) ?? []).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
          const inMonth = day.slice(0, 7) === month;
          const isToday = day === today;
          return (
            <div
              key={day}
              className={cn(
                "min-h-16 min-w-0 border-b border-r border-hairline p-1 sm:min-h-28 sm:p-1.5",
                (i + 1) % 7 === 0 && "border-r-0",
                i >= days.length - 7 && "border-b-0",
                !inMonth && "bg-off/50",
              )}
            >
              <Link
                href={hrefForDay(day)}
                aria-label={`${day}, ${list.length} ${list.length === 1 ? "item" : "items"}`}
                className={cn(
                  "mx-auto flex size-7 items-center justify-center rounded-full text-sm no-underline tabular-nums sm:mx-0",
                  isToday ? "bg-teal font-semibold text-white" : inMonth ? "text-ink hover:bg-off" : "text-muted hover:bg-off",
                )}
              >
                {Number(day.slice(8))}
              </Link>
              {/* Phones: dots only */}
              <div className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden>
                {list.slice(0, 4).map((e) => (
                  <span key={e.id} className={cn("size-1.5 rounded-full", DOTS[e.tone ?? "teal"])} />
                ))}
              </div>
              <ul className="mt-1 hidden gap-0.5 sm:grid">
                {list.slice(0, 3).map((e) => (
                  <li key={e.id} className="min-w-0">
                    <Link
                      href={e.href}
                      title={`${e.time ? `${e.time} ` : ""}${e.title}`}
                      className={cn("line-clamp-2 break-words rounded px-1.5 py-0.5 text-sm leading-snug no-underline transition-colors duration-150", TONES[e.tone ?? "teal"])}
                    >
                      {e.time && <span className="font-semibold tabular-nums">{e.time} </span>}
                      {e.title}
                    </Link>
                  </li>
                ))}
                {list.length > 3 && (
                  <li>
                    <Link href={hrefForDay(day)} className="block px-1.5 text-sm text-muted no-underline hover:text-ink">
                      {list.length - 3} more
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
