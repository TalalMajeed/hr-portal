"use client";

import type { ActionState } from "@/lib/action-state";
import { DEFAULT_QUESTIONS } from "@/lib/apply";
import { ActionForm } from "@/components/ui/action-form";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/field";
import { ListInput } from "@/components/ui/list-input";
import { ModalBody } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";

/** A new post in one step: the title, the ad and what to ask. Used while approvals are off. */
export function QuickAdvertForm({ action, areas }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; areas: string[] }) {
  return (
    <ActionForm action={action} keepValues>
      <ModalBody className="grid gap-4">
        <Field label="Position title" htmlFor="qa-title" required>
          <Input id="qa-title" name="title" placeholder="For example: Founding Faculty, Mathematics" required minLength={3} />
        </Field>
        <FormGrid>
          <Field label="Area" htmlFor="qa-department" required>
            <Input id="qa-department" name="department" list="qa-areas" placeholder="For example: Mathematics" required />
            <datalist id="qa-areas">
              {areas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </Field>
          <Field label="Category" htmlFor="qa-type">
            <Select id="qa-type" name="type" defaultValue="faculty">
              <option value="faculty">Faculty</option>
              <option value="administrative">Administrative</option>
            </Select>
          </Field>
        </FormGrid>
        <Field label="Advertisement" htmlFor="qa-body" hint="Leave a blank line between sections. A first line ending in a colon becomes a heading, and lines starting with • or - become a list." required>
          <Textarea id="qa-body" name="body" rows={12} minLength={50} placeholder={"Paste the ad here. For example:\n\nThe role:\nYou will teach mathematics in the common core.\n\nQualifications:\n• A PhD in mathematics"} required />
        </Field>
        <Field label="Written questions" htmlFor="qa-questions" hint="The form always asks for personal details, education, current job, a CV and two references.">
          <ListInput id="qa-questions" name="questions" itemLabel="question" items={DEFAULT_QUESTIONS} placeholder="For example: A one-page response: how would you teach it?" withRequired />
        </Field>
        <Field label="Closing date and time (PKT)" htmlFor="qa-closing" hint="Leave empty to take applications on a rolling basis">
          <Input id="qa-closing" name="closingAt" type="datetime-local" />
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <SubmitButton name="intent" value="draft" variant="secondary">
            Save as draft
          </SubmitButton>
          <SubmitButton name="intent" value="publish" pendingText="Publishing…">
            Publish now
          </SubmitButton>
        </div>
      </ModalBody>
    </ActionForm>
  );
}
