import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { MessagesSquare, Plus, Presentation, Repeat2, Users } from "lucide-react";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import { approvalsRequired } from "@/lib/workflow";
import { panels, type PanelRound } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { positionForPage } from "@/lib/access";
import { PANEL_ROUNDS, ROUND_LABELS, STAFF_ROLES } from "@/lib/constants";
import { createPanelAction } from "@/actions/panels";
import { ActionForm } from "@/components/ui/action-form";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { EmptyState } from "@/components/ui/empty-state";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input } from "@/components/ui/field";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { PanelCard } from "@/components/panels/panel-card";

export const metadata: Metadata = { title: "Panels" };

const ROUND_INFO: Record<PanelRound, { icon: ReactNode; description: string }> = {
  interview: { icon: <MessagesSquare />, description: "The main interview with each shortlisted candidate." },
  talk: { icon: <Presentation />, description: "A teaching or research talk for faculty posts." },
  second_round: { icon: <Repeat2 />, description: "A presentation and follow-up for the strongest candidates." },
};

export default async function PanelsPage({ params }: PageProps<"/admin/positions/[id]/panels">) {
  const user = await requireUser(STAFF_ROLES);
  const { id } = await params;
  const position = await positionForPage(user, id);
  const list = await db.select().from(panels).where(eq(panels.positionId, position.id)).orderBy(asc(panels.id));
  const missing = PANEL_ROUNDS.filter((r) => !list.some((p) => p.round === r) && (position.type === "faculty" || r !== "talk"));

  const formPanel = missing.length > 0 && (
    <DialogButton
      label={
        <>
          <Plus aria-hidden /> Form a panel
        </>
      }
      title="Form a panel"
      description="One panel per round. A faculty talk or second round can have its own panel."
      icon={<Users />}
      modalSize="lg"
    >
      <ModalBody>
        <ActionForm action={createPanelAction} className="grid gap-5" closeOnSuccess>
          <input type="hidden" name="positionId" value={position.id} />
          <ChoiceCards
            name="round"
            legend="Which round is this panel for?"
            required
            columns={missing.length >= 3 ? 3 : 2}
            defaultValue={missing[0]}
            options={missing.map((r) => ({ value: r, label: ROUND_LABELS[r], description: ROUND_INFO[r].description, icon: ROUND_INFO[r].icon }))}
          />
          <Field label="Panel name" htmlFor="pname" hint="Optional. Left blank, it is named after the round.">
            <Input id="pname" name="name" placeholder="For example: Computer Science interview panel" />
          </Field>
          <div>
            <SubmitButton pendingText="Creating…">Create panel</SubmitButton>
          </div>
        </ActionForm>
      </ModalBody>
    </DialogButton>
  );

  return (
    <div className="grid gap-6">
      {!position.shortlistApproved && (await approvalsRequired()) && (
        <Notice tone="warning" title="The shortlist isn't approved yet">
          You can build the panel now, but candidates should only be scheduled after the ED approves the shortlist.
        </Notice>
      )}
      {list.length > 0 && formPanel && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-muted">
            {list.length} panel{list.length === 1 ? "" : "s"} formed. You can still add one for {missing.map((r) => ROUND_LABELS[r].toLowerCase()).join(" or ")}.
          </p>
          {formPanel}
        </div>
      )}
      {list.length === 0 && (
        <EmptyState title="No panel yet" action={formPanel || undefined}>
          Form the interview panel first, add its members from the directory, then send it to the ED for approval.
        </EmptyState>
      )}
      {list.map((p) => (
        <PanelCard key={p.id} panel={p} user={user} />
      ))}
    </div>
  );
}
