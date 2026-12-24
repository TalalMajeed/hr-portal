"use client";

import { useRef, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { Field, Select } from "@/components/ui/field";
import type { CandidateDetails } from "@/lib/candidate-details";
import { EducationFields, JobFields, PersonalFields } from "./detail-fields";
import { SaveStatus, useAutosave } from "@/components/ui/autosave";

export type PersonalValues = CandidateDetails & { name: string; email: string; phone: string; timezone: string };

/** The same personal, education and job details as the application form. */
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
      <PersonalFields values={values} err={err} />
      <Field label="Time zone" htmlFor="timezone" hint="Interview times are shown in Pakistan time and in this zone.">
        <Select id="timezone" name="timezone" defaultValue={values.timezone}>
          {timezones.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <section className="grid gap-4 border-t border-line pt-5">
        <h3 className="text-lg font-semibold">Education</h3>
        <EducationFields values={values} err={err} />
      </section>
      <section className="grid gap-4 border-t border-line pt-5">
        <h3 className="text-lg font-semibold">Current job</h3>
        <JobFields values={values} err={err} />
      </section>
    </form>
  );
}
