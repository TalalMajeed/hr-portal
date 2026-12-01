"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CalendarClock, CalendarPlus, MapPin, MessagesSquare, Monitor, Presentation, Repeat2, Users, Video } from "lucide-react";
import type { PanelRound } from "@/lib/db/schema";
import { ROUND_LABELS } from "@/lib/constants";
import { formatDual } from "@/lib/format";
import { createEventAction } from "@/actions/scheduling";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { Wizard, type WizardStep } from "@/components/ui/wizard";

export type ScheduleCandidate = { id: number; name: string; appNo: string; tz: string; rounds: PanelRound[] };
export type SchedulePanel = {
  id: number;
  round: PanelRound;
  name: string;
  approved: boolean;
  slots: { id: number; startsAt: string; durationMin: number; available: number; total: number; taken: boolean }[];
};

const ROUND_INFO: Record<PanelRound, { icon: ReactNode; description: string }> = {
  interview: { icon: <MessagesSquare />, description: "The main interview. For shortlisted and reserve candidates." },
  talk: { icon: <Presentation />, description: "A teaching or research talk. For candidates from round one." },
  second_round: { icon: <Repeat2 />, description: "A presentation and questions. For candidates from round one." },
};

const slotLabel =
  "flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2.5 transition-colors duration-150 hover:border-[#c9ced6] has-[:checked]:border-teal has-[:checked]:bg-tint/50";

/** F1, F2, F5, F7, F8 as steps: the session, who it is for, when, where, then a review before the invitation goes out. */
function ScheduleWizard({ positionId, candidates, panels, rounds }: { positionId: number; candidates: ScheduleCandidate[]; panels: SchedulePanel[]; rounds: PanelRound[] }) {
  const [round, setRound] = useState<PanelRound>(rounds.find((r) => candidates.some((c) => c.rounds.includes(r))) ?? rounds[0] ?? "interview");
  const eligible = useMemo(() => candidates.filter((c) => c.rounds.includes(round)), [candidates, round]);
  const [appId, setAppId] = useState<number | null>(null);
  const roundPanels = panels.filter((p) => p.round === round);
  const [panelId, setPanelId] = useState<number | null>(null);
  const [mode, setMode] = useState("online");
  const [slotId, setSlotId] = useState<string>("");

  const candidate = eligible.find((c) => c.id === appId) ?? eligible[0];
  const allPanels = roundPanels.length ? roundPanels : panels;
  const panel = allPanels.find((p) => p.id === panelId) ?? allPanels[0] ?? null;
  const freeSlots = (panel?.slots ?? []).filter((s) => !s.taken);
  const ranked = [...freeSlots].sort((a, b) => b.available - a.available || a.startsAt.localeCompare(b.startsAt));
  const abroad = candidate && candidate.tz !== "Asia/Karachi";

  const steps: WizardStep[] = [
    {
      key: "session",
      title: "Session",
      description: "What kind of session are you scheduling?",
      icon: <CalendarPlus />,
      content: (
        <ChoiceCards
          name="round"
          legend="Kind of session"
          required
          columns={rounds.length >= 3 ? 3 : 2}
          value={round}
          onChange={(v) => {
            setRound(v as PanelRound);
            setAppId(null);
            setPanelId(null);
            setSlotId("");
          }}
          options={rounds.map((r) => ({ value: r, label: ROUND_LABELS[r], description: ROUND_INFO[r].description, icon: ROUND_INFO[r].icon }))}
        />
      ),
    },
    {
      key: "who",
      title: "Who",
      description: "The candidate, and the panel that will see them.",
      icon: <Users />,
      content: (
        <>
          {eligible.length === 0 && (
            <Notice tone="warning">
              {round === "interview" ? "Nobody is on the shortlist or reserve list yet." : `Nobody has had a round one interview yet, so there is no one for a ${ROUND_LABELS[round].toLowerCase()}.`} Go back and pick
              another kind of session.
            </Notice>
          )}
          <Field label="Candidate" htmlFor="sf-app" required hint={round === "interview" ? "Shortlisted and reserve candidates" : "Candidates who have had a round one interview"}>
            <Select id="sf-app" name="applicationId" required value={candidate?.id ?? ""} onChange={(e) => setAppId(Number(e.target.value))}>
              {eligible.length === 0 && <option value="">No candidates ready for this session</option>}
              {eligible.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.appNo})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Panel" htmlFor="sf-panel" hint={allPanels.length ? "Suggested times come from this panel's availability poll" : "Form a panel on the Panels tab to get suggested times"}>
            <Select
              id="sf-panel"
              name="panelId"
              value={panel?.id ?? ""}
              onChange={(e) => {
                setPanelId(Number(e.target.value) || null);
                setSlotId("");
              }}
            >
              {allPanels.length === 0 && <option value="">No panel yet</option>}
              {allPanels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.approved ? "" : " (not approved yet)"}
                </option>
              ))}
            </Select>
          </Field>
        </>
      ),
    },
    {
      key: "when",
      title: "When",
      description: abroad ? `Times are in PKT, with ${candidate?.name.split(" ")[0]}'s local time beside them.` : "Times are in PKT.",
      icon: <CalendarClock />,
      content: (
        <>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium text-ink">Time</legend>
            {ranked.length === 0 && <p className="text-sm text-muted">No open slots from the availability poll for this panel. Enter a time below.</p>}
            {ranked.map((s) => (
              <label key={s.id} className={slotLabel}>
                <span className="flex min-w-0 items-center gap-3">
                  <input type="radio" name="slotId" value={s.id} checked={slotId === String(s.id)} onChange={() => setSlotId(String(s.id))} className="size-4 shrink-0 accent-teal" />
                  <span data-choice-label className="text-base">
                    {formatDual(s.startsAt, candidate?.tz)}
                  </span>
                </span>
                <Badge tone={s.available === s.total && s.total > 0 ? "success" : s.available ? "warning" : "neutral"}>
                  {s.available} of {s.total} panel free
                </Badge>
              </label>
            ))}
            <label className={slotLabel}>
              <span className="flex items-center gap-3">
                <input type="radio" name="slotId" value="" checked={slotId === ""} onChange={() => setSlotId("")} className="size-4 shrink-0 accent-teal" />
                <span data-choice-label className="text-base">
                  Another time
                </span>
              </span>
            </label>
          </fieldset>
          <FormGrid>
            {slotId === "" && (
              <Field label="Date and time (PKT)" htmlFor="sf-start" required>
                <Input id="sf-start" name="startsAt" type="datetime-local" required />
              </Field>
            )}
            <Field label="Length in minutes" htmlFor="sf-dur" hint={slotId === "" ? `Blank means ${round === "talk" ? 30 : 45}` : "Blank keeps the slot's length"}>
              <Input id="sf-dur" name="durationMin" type="number" inputMode="numeric" min={10} max={240} step={5} placeholder={round === "talk" ? "30" : "45"} />
            </Field>
          </FormGrid>
        </>
      ),
    },
    {
      key: "where",
      title: "Where",
      description: "How the session is held and what the candidate should prepare.",
      icon: <MapPin />,
      content: (
        <>
          <ChoiceCards
            name="mode"
            legend="How is it held?"
            required
            value={mode}
            onChange={setMode}
            options={[
              { value: "online", label: "Online", description: "A video call with the waiting room on.", icon: <Monitor /> },
              { value: "in_person", label: "In person", description: "On campus, at a venue you name.", icon: <MapPin /> },
            ]}
          />
          {mode === "online" ? (
            <ChoiceCards
              name="provider"
              legend="Video call"
              compact
              columns={3}
              defaultValue="zoom"
              options={[
                { value: "zoom", label: "Zoom", icon: <Video /> },
                { value: "meet", label: "Google Meet", icon: <Video /> },
                { value: "teams", label: "Microsoft Teams", icon: <Video /> },
              ]}
            />
          ) : (
            <Field label="Venue" htmlFor="sf-venue" required>
              <Input id="sf-venue" name="venue" placeholder="For example: Committee Room 1, Admin Block" required />
            </Field>
          )}
          {round === "talk" && (
            <FormGrid>
              <Field label="Talk topic" htmlFor="sf-topic" required>
                <Input placeholder="For example: Fairness in ranking systems" id="sf-topic" name="topic" required />
              </Field>
              <Field label="Audience" htmlFor="sf-aud">
                <Select id="sf-aud" name="audience" defaultValue="Panel and faculty">
                  <option>Panel only</option>
                  <option>Panel and faculty</option>
                  <option>Panel, faculty and students</option>
                </Select>
              </Field>
            </FormGrid>
          )}
          {round === "second_round" && (
            <Field label="Presentation brief" htmlFor="sf-brief" required hint="What the candidate should present">
              <Textarea
                placeholder="For example: A 10-minute plan for your first year, then questions"
                id="sf-brief"
                name="brief"
                rows={3}
                required
                defaultValue="A 10-minute plan for your first year in the role, followed by questions from the panel."
              />
            </Field>
          )}
          <Field label="What to prepare" htmlFor="sf-prep" hint="Goes into the invitation email">
            <Textarea
              key={round}
              placeholder="For example: A short overview of your research"
              id="sf-prep"
              name="prepNote"
              rows={2}
              defaultValue={round === "interview" ? "Bring your CNIC and original degrees. Join five minutes early to test your audio." : ""}
            />
          </Field>
        </>
      ),
    },
  ];

  return (
    <Wizard
      action={createEventAction}
      steps={steps}
      hiddenFields={<input type="hidden" name="positionId" value={positionId} />}
      submitLabel="Schedule and send invitation"
      pendingLabel="Scheduling…"
      reviewDescription="Check the details. The candidate and the panel get the invitation by email as soon as you confirm."
    />
  );
}

/** Opens the scheduling steps in a popup. */
export function ScheduleButton({
  positionId,
  candidates,
  panels,
  rounds,
  variant = "primary",
  size = "md",
}: {
  positionId: number;
  candidates: ScheduleCandidate[];
  panels: SchedulePanel[];
  rounds: PanelRound[];
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass(variant, size)}>
        <CalendarPlus aria-hidden /> Schedule a session
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        icon={<CalendarPlus />}
        title="Schedule a session"
      >
        <ScheduleWizard positionId={positionId} candidates={candidates} panels={panels} rounds={rounds} />
      </Modal>
    </>
  );
}
