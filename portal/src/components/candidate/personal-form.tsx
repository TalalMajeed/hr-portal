"use client";

import { CnicInput, PhoneInput } from "@/components/ui/formatted-input";
import { useRef, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/field";
import { SaveStatus, useAutosave } from "@/components/ui/autosave";

type Option = { value: string; label: string };

export type PersonalValues = {
  name: string;
  email: string;
  phone: string;
  cnic: string;
  dateOfBirth: string;
  gender: string;
  domicile: string;
  province: string;
  address: string;
  city: string;
  country: string;
  timezone: string;
  researchInterests: string;
};

export function PersonalForm({
  values,
  action,
  genders,
  provinces,
  timezones,
}: {
  values: PersonalValues;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  genders: string[];
  provinces: string[];
  timezones: Option[];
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
        <Field label="CNIC" htmlFor="cnic" hint="13 digits; the dashes go in by themselves" error={err.cnic} required>
          <CnicInput placeholder="12345-1234567-1" id="cnic" name="cnic" defaultValue={values.cnic} aria-invalid={!!err.cnic} />
        </Field>
        <Field label="Date of birth" htmlFor="dateOfBirth" error={err.dateOfBirth} required>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" autoComplete="bday" defaultValue={values.dateOfBirth} aria-invalid={!!err.dateOfBirth} />
        </Field>
        <Field label="Gender" htmlFor="gender" required>
          <Select id="gender" name="gender" defaultValue={values.gender}>
            <option value="">Choose…</option>
            {genders.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Domicile (district)" htmlFor="domicile" required>
          <Input placeholder="For example: Rawalpindi" id="domicile" name="domicile" defaultValue={values.domicile} />
        </Field>
        <Field label="Province" htmlFor="province" required>
          <Select id="province" name="province" defaultValue={values.province}>
            <option value="">Choose…</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Address" htmlFor="address" className="sm:col-span-2" required>
          <Input placeholder="House, street and area" id="address" name="address" autoComplete="street-address" defaultValue={values.address} />
        </Field>
        <Field label="City" htmlFor="city" required>
          <Input placeholder="For example: Islamabad" id="city" name="city" autoComplete="address-level2" defaultValue={values.city} />
        </Field>
        <Field label="Country of residence" htmlFor="country">
          <Input placeholder="For example: Pakistan" id="country" name="country" autoComplete="country-name" defaultValue={values.country} />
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
        <Field label="Research interests" htmlFor="researchInterests" hint="Faculty applicants" className="sm:col-span-2">
          <Textarea placeholder="For example: Number theory, cryptography" id="researchInterests" name="researchInterests" rows={2} defaultValue={values.researchInterests} />
        </Field>
      </FormGrid>
    </form>
  );
}
