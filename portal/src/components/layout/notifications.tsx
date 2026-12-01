"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, Mail } from "lucide-react";
import { markNotificationsSeenAction } from "@/actions/navigation";
import { buttonClass } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { cn } from "@/components/ui/cn";

export type NotificationItem = { id: number; subject: string; when: string; href: string; unread: boolean; body: string };

/**
 * The bell: every portal message to this user, newest first, with an unread count.
 * Opening it marks them read; picking one shows the whole message in a popup.
 */
export function Notifications({ items, unread, allHref }: { items: NotificationItem[]; unread: number; allHref?: string }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(unread);
  const [reading, setReading] = useState<NotificationItem | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && count > 0) {
      setCount(0);
      void markNotificationsSeenAction();
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        className="relative inline-flex size-9 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink"
      >
        <Bell className="size-4" />
        {count > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-xs font-semibold leading-[18px] text-white tabular-nums" aria-hidden>
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      {open && (
        <div className="pop-in absolute right-0 top-full z-50 mt-2 w-[min(380px,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl border border-line bg-white">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <p className="text-[15px] font-semibold">Notifications</p>
            {allHref && (
              <Link href={allHref} onClick={() => setOpen(false)} className="text-sm font-medium">
                See all
              </Link>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-base text-muted">Nothing yet. Messages from DU appear here.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-hairline overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setReading(n);
                      setOpen(false);
                    }}
                    className="flex w-full gap-3 px-4 py-3 text-left hover:bg-off"
                  >
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", n.unread ? "bg-tint text-teal-dark" : "bg-off text-muted")}>
                      <Mail className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-base text-ink", n.unread && "font-semibold")}>{n.subject}</span>
                      <span className="line-clamp-1 block text-sm text-muted">{n.body}</span>
                      <span className="block text-sm text-muted">{n.when}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal portal open={!!reading} onClose={() => setReading(null)} title={reading?.subject ?? ""} description={reading?.when} icon={<Mail />}>
        <ModalBody>
          <p className="whitespace-pre-line break-words text-base text-ink">{reading?.body}</p>
          {reading?.href && (
            <div className="mt-5 flex justify-end">
              <Link href={reading.href} onClick={() => setReading(null)} className={buttonClass("secondary")}>
                Open the related page <ArrowRight aria-hidden />
              </Link>
            </div>
          )}
        </ModalBody>
      </Modal>
    </div>
  );
}
