"use client";

import { CnicInput, PhoneInput } from "@/components/ui/formatted-input";
import { useState } from "react";
import { FileUp, GraduationCap, UserPlus, UserRound } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { buttonClass } from "@/components/ui/button";
import { Field, FormGrid, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Wizard, type WizardStep } from "@/components/ui/wizard";

/** B6: an agency adds a sourced candidate and their CV, step by step in a popup. */
export function AgencyCandidateButton({
  positionId,
  action,
  levels,
  accept,
}: {
  positionId: number;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  levels: { value: string; label: string }[];
  accept: string;
}) {
  const [open, setOpen] = useState(false);

  const steps: WizardStep[] = [
    {
      key: "who",
      title: "The candidate",
      description: "Who they are and how DU can reach them.",
      icon: <UserRound />,
      content: (
        <FormGrid>
          <Field label="Full name" htmlFor="ag-name" required>
            <Input placeholder="For example: Ayesha Khan" id="ag-name" name="name" required minLength={2} />
          </Field>
          <Field label="Mobile number" htmlFor="ag-phone" required>
            <PhoneInput placeholder="+92 300 1234567" id="ag-phone" name="phone" required />
          </Field>
          <Field label="CNIC" htmlFor="ag-cnic" hint="Used to spot duplicates with direct applications">
            <CnicInput placeholder="12345-1234567-1" id="ag-cnic" name="cnic" />
          </Field>
          <Field label="Email" htmlFor="ag-email" hint="Optional. Without it the candidate gets no emails.">
            <Input placeholder="name@example.com" id="ag-email" name="email" type="email" />
          </Field>
        </FormGrid>
      ),
    },
    {
      key: "background",
      title: "Background",
      description: "Their highest qualification and experience, checked against the post's criteria.",
      icon: <GraduationCap />,
      content: (
        <FormGrid>
          <Field label="Highest degree" htmlFor="ag-degree">
            <Input id="ag-degree" name="degree" placeholder="For example: MS Supply Chain Management" />
          </Field>
          <Field label="Degree level" htmlFor="ag-level">
            <Select id="ag-level" name="level" defaultValue="5">
              {levels.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Field of study" htmlFor="ag-field">
            <Input placeholder="For example: Mathematics" id="ag-field" name="field" />
          </Field>
          <Field label="Institution" htmlFor="ag-institution">
            <Input placeholder="For example: Quaid-i-Azam University" id="ag-institution" name="institution" />
          </Field>
          <Field label="Years of relevant experience" htmlFor="ag-years">
            <Input placeholder="0" id="ag-years" name="years" type="number" min={0} max={50} inputMode="numeric" defaultValue={0} />
          </Field>
        </FormGrid>
      ),
    },
    {
      key: "cv",
      title: "CV",
      description: "Attach the candidate's CV.",
      icon: <FileUp />,
      content: (
        <Field label="CV" htmlFor="ag-cv" hint="PDF, JPG or PNG" required>
          <Input id="ag-cv" name="cv" type="file" accept={accept} required className="h-auto py-2" />
        </Field>
      ),
    },
  ];

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
        <UserPlus aria-hidden /> Add a candidate
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        icon={<UserPlus />}
        title="Add a candidate"
      >
        <Wizard
          action={action}
          steps={steps}
          hiddenFields={<input type="hidden" name="positionId" value={positionId} />}
          submitLabel="Add candidate"
          pendingLabel="Adding…"
          reviewDescription="Check the details, then add the candidate."
        />
      </Modal>
    </>
  );
}
