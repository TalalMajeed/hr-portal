"use client";

import { PhoneInput } from "@/components/ui/formatted-input";
import { useRef, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { Field, FormGrid, Input, Select } from "@/components/ui/field";
import { SaveStatus, useAutosave } from "@/components/ui/autosave";

export type PersonalValues = { name: string; email: string; phone: string; timezone: string };

/** Contact details: the only personal information DU asks a candidate for. */
export function PersonalForm({
  values,
  action,
  timezones,
}: {
  values: PersonalValues;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  timezones: { value: string; label: string }[];
}) {
  const form = useRef<HTMLFormElement>(null);
  // Errors show only for fields the person has left, not while they are still typing.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const { state, schedule, flush } = useAutosave(() => (form.current ? action(null, new FormData(form.current)) : null));
  const all = state.fieldErrors ?? {};
  const err = Object.fromEntries(Object.entries(all).filter(([k]) => touched.has(k)));
  // A problem only in a field still being typed in isn't worth a red line yet.
  const quiet = state.status === "error" && Object.keys(all).length > 0 && Object.keys(err).length === 0;
  return (
    <form
      ref={form}
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void flush();
      }}
      onChange={schedule}
      onBlur={(e) => {
        const name = (e.target as EventTarget & { name?: string }).name;
        if (name) setTouched((t) => (t.has(name) ? t : new Set(t).add(name)));
        void flush();
      }}
    >
      <SaveStatus state={quiet ? { status: "idle" } : state} />
      <FormGrid>
        <Field label="Full name" htmlFor="name" error={err.name} required>
          <Input placeholder="For example: Ayesha Khan" id="name" name="name" autoComplete="name" defaultValue={values.name} aria-invalid={!!err.name} />
        </Field>
        <Field label="Email" htmlFor="email" hint="Your sign-in email. Contact HR to change it.">
          <Input placeholder="name@example.com" id="email" value={values.email} disabled readOnly />
        </Field>
        <Field label="Mobile number" htmlFor="phone" error={err.phone} required>
          <PhoneInput placeholder="+92 300 1234567" id="phone" name="phone" defaultValue={values.phone} aria-invalid={!!err.phone} />
        </Field>
        <Field label="Time zone" htmlFor="timezone" hint="Interview times are shown in Pakistan time and in this zone.">
          <Select id="timezone" name="timezone" defaultValue={values.timezone}>
            {timezones.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
    </form>
  );
}
