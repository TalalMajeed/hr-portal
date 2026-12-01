"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronDown, Mail, Paperclip, Tag, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { IconTile } from "@/components/ui/card";
import { Modal, ModalBody } from "@/components/ui/modal";
import { kindIcon } from "./kind-icon";

export type EmailItem = {
  id: number;
  subject: string;
  toEmail: string;
  toName: string;
  kindKey: string;
  kind: string;
  /** Short time shown on the row: the hour when grouped by day, otherwise the date. */
  when: string;
  sentAt: string;
  body: string;
  attachments: { name: string; url: string }[];
  applicationId: number | null;
};

export type EmailGroup = { key: string; label: string; hint?: string; items: EmailItem[] };

const GROUP_ICON = { day: <CalendarDays />, type: <Tag />, to: <UserRound /> };

/** The outbox as groups. Each group folds away; a row opens the full email in a popup. */
export function EmailList({ groups, groupBy, openAll }: { groups: EmailGroup[]; groupBy: "day" | "type" | "to"; openAll?: boolean }) {
  const [open, setOpen] = useState<EmailItem | null>(null);
  return (
    <>
      <div className="grid gap-4">
        {groups.map((g, gi) => (
          <section key={g.key} className="overflow-hidden rounded-xl border border-line bg-white">
            <details className="group" open={openAll || gi < 3}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-off/60 group-open:border-b group-open:border-line [&::-webkit-details-marker]:hidden">
                <IconTile>{groupBy === "type" ? kindIcon(g.key) : GROUP_ICON[groupBy]}</IconTile>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold leading-6 text-ink">{g.label}</span>
                  {g.hint && <span className="block truncate text-sm text-muted">{g.hint}</span>}
                </span>
                <Badge>
                  {g.items.length} {g.items.length === 1 ? "email" : "emails"}
                </Badge>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-hairline">
                {g.items.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => setOpen(e)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-off/60">
                      <IconTile tone="neutral">{kindIcon(e.kindKey)}</IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-medium text-ink">{e.subject}</span>
                        <span className="block truncate text-sm text-muted">
                          To {e.toName ? `${e.toName}, ${e.toEmail}` : e.toEmail}
                          <span className="sm:hidden">, {e.when}</span>
                        </span>
                      </span>
                      {groupBy !== "type" && <Badge className="hidden md:inline-flex">{e.kind}</Badge>}
                      <span className="hidden shrink-0 whitespace-nowrap text-sm tabular-nums text-muted sm:block">{e.when}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        ))}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.subject ?? ""} description={open ? `${open.kind}, ${open.sentAt}` : undefined} icon={open ? kindIcon(open.kindKey) : <Mail />} size="lg">
        {open && (
          <ModalBody className="grid gap-4">
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-sm text-muted">To</dt>
                <dd className="break-words text-base font-medium text-ink">{open.toName ? `${open.toName}, ${open.toEmail}` : open.toEmail}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-sm text-muted">Sent</dt>
                <dd className="text-base font-medium text-ink">{open.sentAt}</dd>
              </div>
            </dl>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-line bg-off/60 px-4 py-3 font-sans text-base text-ink">{open.body}</pre>
            {open.attachments.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {open.attachments.map((a) => (
                  <li key={a.url}>
                    <a href={a.url} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
                      <Paperclip aria-hidden /> {a.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {open.applicationId && (
                <Link href={`/admin/applications/${open.applicationId}`} className={buttonClass("secondary")}>
                  Open the application
                </Link>
              )}
              <button type="button" onClick={() => setOpen(null)} className={buttonClass("primary")}>
                Close
              </button>
            </div>
          </ModalBody>
        )}
      </Modal>
    </>
  );
}
