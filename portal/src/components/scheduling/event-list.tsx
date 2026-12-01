import Link from "next/link";
import { CalendarClock, CalendarPlus, ExternalLink, MapPin, MessagesSquare, Presentation, Repeat2, Video } from "lucide-react";
import type { ReactNode } from "react";
import type { events, PanelRound, users } from "@/lib/db/schema";
import { ROUND_LABELS } from "@/lib/constants";
import { formatDual, isoToPktInput } from "@/lib/format";
import { PROVIDER_LABELS, isPast } from "@/lib/scheduling";
import { newMeetingLinkAction, rescheduleEventAction, setEventStatusAction } from "@/actions/scheduling";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Field, Input } from "@/components/ui/field";
import { EventStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { IconTile } from "@/components/ui/card";
import { DialogButton, ModalBody } from "@/components/ui/modal";

export type EventItem = { event: typeof events.$inferSelect; candidate: typeof users.$inferSelect; tz: string; appNo: string | null; panelName: string };

const ROUND_ICONS: Record<PanelRound, ReactNode> = { interview: <MessagesSquare />, talk: <Presentation />, second_round: <Repeat2 /> };

/** F3, F4, F5, F6: each session with its status, link, and per-session actions. Reschedule and new links open in popups. */
export function EventList({ items }: { items: EventItem[] }) {
  return (
    <ul className="grid gap-3">
      {items.map(({ event: e, candidate, tz, appNo, panelName }) => {
        const open = !["cancelled", "completed", "declined"].includes(e.status);
        return (
          <li key={e.id} className="rounded-xl border border-line bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-start gap-3">
                <IconTile tone={open ? "teal" : "neutral"}>{ROUND_ICONS[e.round]}</IconTile>
                <div className="min-w-0">
                  <p className="text-base font-semibold">
                    <Link href={`/admin/applications/${e.applicationId}`}>{candidate.name}</Link> <span className="font-normal text-muted">{appNo}</span>
                  </p>
                  <p className="text-base text-ink">{formatDual(e.startsAt, tz)}</p>
                  <p className="text-sm text-muted">
                    {ROUND_LABELS[e.round]} · {e.durationMin} minutes{panelName ? ` · ${panelName}` : ""}
                  </p>
                  {e.topic && (
                    <p className="mt-1 text-sm">
                      Topic: {e.topic}
                      {e.audience ? ` · Audience: ${e.audience}` : ""}
                    </p>
                  )}
                  {e.brief && <p className="mt-1 text-sm">Brief: {e.brief}</p>}
                  {e.mode === "online" ? (
                    e.meetingUrl && (
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                        <a href={e.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium">
                          <Video className="size-4" aria-hidden /> {PROVIDER_LABELS[e.meetingProvider] ?? "Meeting"} link <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                        {e.passcode && <span className="text-muted">Passcode {e.passcode}</span>}
                        {e.waitingRoom && <Badge>Waiting room on</Badge>}
                        {e.meetingUrl.includes("simulated") && <Badge tone="sand">Simulated link</Badge>}
                      </p>
                    )
                  ) : (
                    <p className="mt-1.5 flex items-center gap-1 text-sm">
                      <MapPin className="size-4 text-muted" aria-hidden /> {e.venue}
                    </p>
                  )}
                  {e.candidateNote && <p className="mt-2 rounded-lg border border-warning-line bg-warning-tint px-3 py-2 text-sm">Candidate&apos;s note: {e.candidateNote}</p>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <EventStatusBadge status={e.status} />
                {e.status === "confirmed" && (
                  <a href={`/api/events/${e.id}/ics`} className="inline-flex items-center gap-1 text-sm font-medium">
                    <CalendarPlus className="size-4" aria-hidden /> Calendar file
                  </a>
                )}
              </div>
            </div>
            {open && (
              <div className="flex max-w-full flex-wrap items-center gap-2 border-t border-hairline px-4 py-2.5">
                <DialogButton
                  variant={e.status === "reschedule_requested" ? "primary" : "secondary"}
                  size="sm"
                  label={
                    <>
                      <CalendarClock aria-hidden /> {e.status === "reschedule_requested" ? "Reschedule (requested)" : "Reschedule"}
                    </>
                  }
                  title={`Move ${candidate.name}'s ${ROUND_LABELS[e.round].toLowerCase()}`}
                  description="The candidate and the panel are told about the new time."
                  icon={<CalendarClock />}
                >
                  <ModalBody>
                    <ActionForm action={rescheduleEventAction} className="grid gap-4" closeOnSuccess>
                      <input type="hidden" name="eventId" value={e.id} />
                      <Field label="New date and time (PKT)" htmlFor={`rs-${e.id}`} required>
                        <Input id={`rs-${e.id}`} name="startsAt" type="datetime-local" defaultValue={isoToPktInput(e.startsAt)} required />
                      </Field>
                      <Field label="Reason" htmlFor={`rs-reason-${e.id}`} hint="Included in the email">
                        <Input placeholder="For example: A panel member is travelling" id={`rs-reason-${e.id}`} name="reason" defaultValue={e.status === "reschedule_requested" ? "Candidate asked for another time" : ""} />
                      </Field>
                      <div>
                        <SubmitButton pendingText="Moving…">Move and notify</SubmitButton>
                      </div>
                    </ActionForm>
                  </ModalBody>
                </DialogButton>
                {e.mode === "online" && (
                  <DialogButton
                    variant="secondary"
                    size="sm"
                    label={
                      <>
                        <Video aria-hidden /> New meeting link
                      </>
                    }
                    title="Create a new meeting link"
                    description="The old link is replaced and everyone is sent the new one."
                    icon={<Video />}
                  >
                    <ModalBody>
                      <ActionForm action={newMeetingLinkAction} className="grid gap-4" closeOnSuccess>
                        <input type="hidden" name="eventId" value={e.id} />
                        <ChoiceCards
                          name="provider"
                          legend="Video call"
                          compact
                          columns={3}
                          defaultValue={e.meetingProvider || "zoom"}
                          options={[
                            { value: "zoom", label: "Zoom", icon: <Video /> },
                            { value: "meet", label: "Google Meet", icon: <Video /> },
                            { value: "teams", label: "Microsoft Teams", icon: <Video /> },
                          ]}
                        />
                        <div>
                          <SubmitButton pendingText="Creating…">Create and send</SubmitButton>
                        </div>
                      </ActionForm>
                    </ModalBody>
                  </DialogButton>
                )}
                {e.status !== "confirmed" && (
                  <ActionForm action={setEventStatusAction} showSuccess={false}>
                    <input type="hidden" name="eventId" value={e.id} />
                    <input type="hidden" name="status" value="confirmed" />
                    <SubmitButton size="sm" variant="ghost">
                      Mark confirmed
                    </SubmitButton>
                  </ActionForm>
                )}
                {isPast(e.startsAt) && (
                  <ActionForm action={setEventStatusAction} showSuccess={false}>
                    <input type="hidden" name="eventId" value={e.id} />
                    <input type="hidden" name="status" value="completed" />
                    <SubmitButton size="sm" variant="ghost">
                      Mark completed
                    </SubmitButton>
                  </ActionForm>
                )}
                <ActionForm action={setEventStatusAction} showSuccess={false} className="sm:ml-auto">
                  <input type="hidden" name="eventId" value={e.id} />
                  <input type="hidden" name="status" value="cancelled" />
                  <ConfirmButton question="Cancel and tell everyone?" confirmText="Cancel session">
                    Cancel
                  </ConfirmButton>
                </ActionForm>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
