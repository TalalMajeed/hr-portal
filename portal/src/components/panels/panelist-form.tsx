import { PhoneInput } from "@/components/ui/formatted-input";
import { Building2, Globe } from "lucide-react";
import type { users } from "@/lib/db/schema";
import { savePanelistAction } from "@/actions/panels";
import { ActionForm } from "@/components/ui/action-form";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { ModalBody } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, FormGrid, Input } from "@/components/ui/field";

/** Add or edit a panel member in the directory (E1). Shown in a popup, which closes once the save works. */
export function PanelistForm({ person }: { person?: typeof users.$inferSelect }) {
  const p = person;
  const key = p ? `pm-${p.id}` : "pm-new";
  return (
    <ModalBody>
      <ActionForm action={savePanelistAction} className="grid gap-5" closeOnSuccess>
        {p && <input type="hidden" name="id" value={p.id} />}
        <ChoiceCards
          name="external"
          legend="Where are they from?"
          required
          defaultValue={p ? (p.external ? "on" : "off") : "off"}
          options={[
            { value: "off", label: "Internal", description: "DU faculty or staff.", icon: <Building2 /> },
            { value: "on", label: "External", description: "From another university or organisation.", icon: <Globe /> },
          ]}
        />
        <FormGrid>
          <Field label="Name" htmlFor={`${key}-name`} required>
            <Input placeholder="For example: Dr. Imran Qadir" id={`${key}-name`} name="name" defaultValue={p?.name} required minLength={2} />
          </Field>
          <Field label="Email" htmlFor={`${key}-email`} required hint="Invitations and reminders go here">
            <Input placeholder="name@example.com" id={`${key}-email`} name="email" type="email" defaultValue={p?.email} required />
          </Field>
          <Field label="Designation" htmlFor={`${key}-designation`}>
            <Input placeholder="For example: Associate Professor" id={`${key}-designation`} name="designation" defaultValue={p?.designation} />
          </Field>
          <Field label="Organisation" htmlFor={`${key}-org`}>
            <Input placeholder="For example: NUST" id={`${key}-org`} name="organisation" defaultValue={p?.organisation} />
          </Field>
          <Field label="Phone" htmlFor={`${key}-phone`}>
            <PhoneInput placeholder="+92 300 1234567" id={`${key}-phone`} name="phone" defaultValue={p?.phone} />
          </Field>
          <Field label="Discipline" htmlFor={`${key}-discipline`} hint="Helps you pick the right people for a panel">
            <Input placeholder="For example: Mathematics" id={`${key}-discipline`} name="discipline" defaultValue={p?.discipline} />
          </Field>
        </FormGrid>
        <p className="text-sm text-muted">Every panel member gets a secure link that signs them in without a password.</p>
        <div className="flex max-w-full flex-wrap gap-2">
          <SubmitButton>{p ? "Save changes" : "Add to directory"}</SubmitButton>
        </div>
      </ActionForm>
    </ModalBody>
  );
}
