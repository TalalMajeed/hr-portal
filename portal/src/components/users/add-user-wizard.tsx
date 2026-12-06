"use client";

import { PhoneInput } from "@/components/ui/formatted-input";
import { useState } from "react";
import { Building2, IdCard, KeyRound, Link2, ShieldCheck, UserPlus } from "lucide-react";
import type { Role } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";
import { ROLE_LABELS } from "@/lib/constants";
import { buttonClass } from "@/components/ui/button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Field, FormGrid, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Wizard, type WizardStep } from "@/components/ui/wizard";
import { ROLE_META } from "./roles";

type StaffRole = Exclude<Role, "candidate">;

/** I10: add a staff, reviewer, panel, Board or agency account in three short steps and a review. */
export function AddUserButton({ action, roles, departments }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; roles: StaffRole[]; departments: string[] }) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<StaffRole>(roles.includes("hiring_lead") ? "hiring_lead" : roles[0]);
  const canBeExternal = role === "reviewer" || role === "panel";
  const isAgency = role === "agency";
  const academic = role === "hiring_lead" || role === "reviewer" || role === "panel";

  const steps: WizardStep[] = [
    {
      key: "role",
      title: "Role",
      description: "The role decides what this person can see and do.",
      icon: <ShieldCheck />,
      content: (
        <ChoiceCards
          name="role"
          legend="What will this person do?"
          required
          value={role}
          onChange={(v) => setRole(v as StaffRole)}
          options={roles.map((r) => ({ value: r, label: ROLE_LABELS[r], description: ROLE_META[r].description, icon: ROLE_META[r].icon }))}
        />
      ),
    },
    {
      key: "person",
      title: "Who they are",
      description: "Their name and how to reach them.",
      icon: <IdCard />,
      content: (
        <>
          <Field label={isAgency ? "Contact person or agency name" : "Full name"} htmlFor="au-name" required>
            <Input id="au-name" name="name" placeholder={isAgency ? "For example: Career Pakistan" : "For example: Dr. Imran Qadir"} required minLength={2} />
          </Field>
          <FormGrid>
            <Field label="Email" htmlFor="au-email" required hint="Their sign-in and where notifications go">
              <Input id="au-email" name="email" type="email" placeholder="name@example.com" required />
            </Field>
            <Field label="Phone" htmlFor="au-phone">
              <PhoneInput id="au-phone" name="phone" placeholder="+92 300 1234567" />
            </Field>
          </FormGrid>
        </>
      ),
    },
    {
      key: "work",
      title: isAgency ? "Agency" : "Work and access",
      description: canBeExternal ? "Where they work and how they sign in." : "Where they work.",
      icon: <Building2 />,
      content: (
        <>
          <FormGrid>
            <Field label="Designation" htmlFor="au-des">
              <Input id="au-des" name="designation" placeholder={isAgency ? "For example: Account manager" : "For example: Associate Professor"} />
            </Field>
            <Field label="Organisation" htmlFor="au-org" hint={isAgency ? "The agency's registered name" : "Leave blank for Daanish University"}>
              <Input id="au-org" name="organisation" placeholder={isAgency ? "For example: Career Pakistan" : "For example: NUST"} />
            </Field>
            {!isAgency && (
              <Field label="Department" htmlFor="au-dept">
                <Input id="au-dept" name="department" list="au-departments" placeholder="For example: Computer Science" />
                <datalist id="au-departments">
                  {departments.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </Field>
            )}
            {academic && (
              <Field label="Discipline" htmlFor="au-disc">
                <Input id="au-disc" name="discipline" placeholder="For example: Mathematics" />
              </Field>
            )}
          </FormGrid>
          {canBeExternal && (
            <ChoiceCards
              name="external"
              legend="How will they sign in?"
              defaultValue="off"
              options={[
                { value: "off", label: "Email and password", description: "For DU staff. We email a link to set a password.", icon: <KeyRound /> },
                { value: "on", label: "Secure link", description: "For people outside DU. No password; you copy their link from the list.", icon: <Link2 /> },
              ]}
            />
          )}
        </>
      ),
    },
  ];

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
        <UserPlus aria-hidden /> Add user
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg" icon={<UserPlus />} title="Add a user">
        <Wizard action={action} steps={steps} submitLabel="Add user" pendingLabel="Adding…" reviewDescription="Check the details. People with a password get an email with a link to set it." />
      </Modal>
    </>
  );
}
