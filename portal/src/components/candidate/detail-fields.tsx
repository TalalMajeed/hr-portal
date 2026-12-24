"use client";

import { useState } from "react";
import { currentJob, DEGREES, type CandidateDetails } from "@/lib/candidate-details";
import { Checkbox, Field, FormGrid, Input } from "@/components/ui/field";
import { CnicInput, PhoneInput } from "@/components/ui/formatted-input";

type Errors = Record<string, string | undefined>;

/** Name, father's name, CNIC (or passport), phone, email and field. */
export function PersonalFields({ values, err }: { values: CandidateDetails & { name: string; email: string; phone: string }; err: Errors }) {
  const [noCnic, setNoCnic] = useState(!!values.passport);
  return (
    <FormGrid>
      <Field label="Full name" htmlFor="name" error={err.name} required>
        <Input id="name" name="name" autoComplete="name" placeholder="For example: Ayesha Khan" defaultValue={values.name} required minLength={2} maxLength={120} aria-invalid={!!err.name} />
      </Field>
      <Field label="Father's name" htmlFor="fatherName" error={err.fatherName} required>
        <Input id="fatherName" name="fatherName" placeholder="For example: Tariq Khan" defaultValue={values.fatherName} required minLength={2} maxLength={120} aria-invalid={!!err.fatherName} />
      </Field>
      <div className="grid content-start gap-2">
        {noCnic ? (
          <Field label="Passport number" htmlFor="passport" error={err.passport} required>
            <Input id="passport" name="passport" placeholder="For example: AB1234567" defaultValue={values.passport} required maxLength={30} aria-invalid={!!err.passport} />
          </Field>
        ) : (
          <Field label="CNIC number" htmlFor="cnic" error={err.cnic} required>
            <CnicInput id="cnic" name="cnic" placeholder="12345-1234567-1" defaultValue={values.cnic} required aria-invalid={!!err.cnic} />
          </Field>
        )}
        <Checkbox name="noCnic" checked={noCnic} onChange={(e) => setNoCnic(e.target.checked)} label="I don't have a Pakistani CNIC" />
      </div>
      <Field label="Phone number" htmlFor="phone" hint="With country code" error={err.phone} required>
        <PhoneInput id="phone" name="phone" placeholder="+92 300 1234567" defaultValue={values.phone} required aria-invalid={!!err.phone} />
      </Field>
      <Field label="Email" htmlFor="email" hint="Your sign-in email">
        <Input id="email" value={values.email} placeholder="name@example.com" disabled readOnly />
      </Field>
      <Field label="Field or discipline" htmlFor="field" error={err.field} required>
        <Input id="field" name="field" placeholder="For example: Applied Mathematics" defaultValue={values.field} required minLength={2} maxLength={160} aria-invalid={!!err.field} />
      </Field>
    </FormGrid>
  );
}

/** Bachelors, Masters and PhD: the university and the two years for each. */
export function EducationFields({ values, err }: { values: CandidateDetails; err: Errors }) {
  return (
    <div className="grid gap-6">
      {DEGREES.map((d) => {
        const e = values.education.find((x) => x.level === d.level);
        const id = `edu_${d.key}`;
        return (
          <fieldset key={d.key}>
            <legend className="mb-3 text-base font-semibold">
              {d.label}
              {!d.required && <span className="font-normal text-muted"> (leave empty if you don&apos;t have one)</span>}
            </legend>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px_140px]">
              <Field label="University" htmlFor={`${id}_university`} error={err[`${id}_university`]} required={d.required}>
                <Input id={`${id}_university`} name={`${id}_university`} placeholder="For example: NUST, Islamabad" defaultValue={e?.institution} required={d.required} maxLength={200} aria-invalid={!!err[`${id}_university`]} />
              </Field>
              <Field label="Starting year" htmlFor={`${id}_from`} error={err[`${id}_from`]} required={d.required}>
                <Input id={`${id}_from`} name={`${id}_from`} inputMode="numeric" placeholder="2010" defaultValue={e?.startYear} required={d.required} maxLength={4} aria-invalid={!!err[`${id}_from`]} />
              </Field>
              <Field label="Ending year" htmlFor={`${id}_to`} error={err[`${id}_to`]} required={d.required}>
                <Input id={`${id}_to`} name={`${id}_to`} inputMode="numeric" placeholder="2014" defaultValue={e?.year} required={d.required} maxLength={4} aria-invalid={!!err[`${id}_to`]} />
              </Field>
            </div>
          </fieldset>
        );
      })}
      <p className="text-sm text-muted">Still studying? Enter the year you expect to finish.</p>
    </div>
  );
}

/** The current job, or a tick for people who aren't working. */
export function JobFields({ values, err }: { values: CandidateDetails; err: Errors }) {
  const [notWorking, setNotWorking] = useState(values.notWorking);
  const job = currentJob(values.experience);
  return (
    <div className="grid gap-4">
      <Checkbox name="notWorking" checked={notWorking} onChange={(e) => setNotWorking(e.target.checked)} label="I'm not working at the moment" />
      {/* Hidden rather than removed, so unticking the box brings back what was typed. */}
      <fieldset disabled={notWorking} hidden={notWorking}>
        <FormGrid>
          <Field label="Organisation name" htmlFor="job_organisation" error={err.job_organisation} className="sm:col-span-2" required>
            <Input id="job_organisation" name="job_organisation" placeholder="For example: Quaid-i-Azam University" defaultValue={job?.employer} required maxLength={200} aria-invalid={!!err.job_organisation} />
          </Field>
          <Field label="Position" htmlFor="job_position" error={err.job_position} required>
            <Input id="job_position" name="job_position" placeholder="For example: Assistant Professor" defaultValue={job?.designation} required maxLength={200} aria-invalid={!!err.job_position} />
          </Field>
          <Field label="Starting date" htmlFor="job_from" error={err.job_from} required>
            <Input id="job_from" name="job_from" type="date" defaultValue={job?.from} required aria-invalid={!!err.job_from} />
          </Field>
        </FormGrid>
      </fieldset>
    </div>
  );
}
