"use client";

import { useRef, useState, useTransition } from "react";
import { FileText, FileUp, PenLine, UserRound, UsersRound } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import type { AdvertQuestion, Reference } from "@/lib/db/schema";
import type { ProfileUploadResult } from "@/actions/candidate";
import { ANSWER_MAX, REFERENCES_NEEDED } from "@/lib/apply";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/ui/field";
import { PhoneInput } from "@/components/ui/formatted-input";
import { SaveStatus, useAutosave } from "@/components/ui/autosave";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { FileSlot } from "./file-slot";

type Doc = { id: number; filename: string };

/**
 * The whole application on one page: contact details, CV, the ad's questions, two references.
 * It saves as people type, so they can leave and come back. The action is called directly
 * rather than as the form's action, so a rejected submission never clears what they wrote.
 */
export function ApplyForm({
  positionId,
  action,
  upload,
  values,
  questions,
  uploads,
  cv,
  limitMb,
  accept,
}: {
  positionId: number;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  upload: (fd: FormData) => Promise<ProfileUploadResult>;
  values: { name: string; email: string; phone: string; answers: Record<string, string>; references: Reference[]; consent: boolean };
  questions: AdvertQuestion[];
  uploads: { key: string; label: string; required: boolean; current: string | null }[];
  cv: Doc | null;
  limitMb: number;
  accept: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ text: string; fields: Record<string, string> } | null>(null);
  const [submitting, start] = useTransition();
  const read = (intent: "draft" | "submit") => {
    const fd = new FormData(form.current!);
    fd.set("intent", intent);
    // Files go up with the submission only, not with every pause in typing.
    if (intent === "draft") for (const u of uploads) fd.delete(`upload_${u.key}`);
    return fd;
  };
  const { state, schedule, setState } = useAutosave(() => (form.current && !submitting ? action(null, read("draft")) : null));
  const err = error?.fields ?? {};

  /** Once the CV is in, its "upload your CV" error is out of date. */
  const uploadCv = async (fd: FormData) => {
    const r = await upload(fd);
    if (r.ok) setError((e) => (e?.fields.cv ? { ...e, fields: { ...e.fields, cv: "" } } : e));
    return r;
  };

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await action(null, read("submit"));
      if (r?.error) {
        setError({ text: r.error, fields: r.fieldErrors ?? {} });
        setState({ status: "idle" });
        setTimeout(() => message.current?.focus());
      }
    });

  return (
    <form
      ref={form}
      className="grid max-w-3xl gap-6"
      onChange={schedule}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input type="hidden" name="positionId" value={positionId} />
      <div ref={message} tabIndex={-1} className="scroll-mt-20 outline-none empty:hidden">
        {error && <Notice tone="error">{error.text}</Notice>}
      </div>

      <Card>
        <CardHeader icon={<UserRound />} title="Your details" />
        <CardBody>
          <FormGrid>
            <Field label="Full name" htmlFor="name" error={err.name} required>
              <Input id="name" name="name" autoComplete="name" placeholder="For example: Ayesha Khan" defaultValue={values.name} required minLength={2} maxLength={120} aria-invalid={!!err.name} />
            </Field>
            <Field label="Mobile number" htmlFor="phone" hint="With country code" error={err.phone} required>
              <PhoneInput id="phone" name="phone" placeholder="+92 300 1234567" defaultValue={values.phone} required aria-invalid={!!err.phone} />
            </Field>
            <Field label="Email" htmlFor="email" className="sm:col-span-2">
              <Input id="email" value={values.email} placeholder="name@example.com" disabled readOnly />
            </Field>
          </FormGrid>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={<FileText />} title="CV" />
        <CardBody>
          <FileSlot upload={uploadCv} kind="cv" title="Detailed CV" formats="PDF, JPG or PNG" current={cv} limitMb={limitMb} />
          {err.cv && <p className="mt-1.5 text-sm font-medium text-danger">{err.cv}</p>}
        </CardBody>
      </Card>

      {questions.length > 0 && (
        <Card>
          <CardHeader icon={<PenLine />} title="Written answers" description="Type or paste your text. It saves as you go." />
          <CardBody className="grid gap-6">
            {questions.map((q) => (
              <Field key={q.key} label={q.label} htmlFor={q.key} error={err[q.key]} required={q.required}>
                <Textarea id={q.key} name={q.key} rows={10} defaultValue={values.answers[q.key] ?? ""} maxLength={ANSWER_MAX} required={q.required} placeholder="Write in paragraphs" aria-invalid={!!err[q.key]} />
              </Field>
            ))}
          </CardBody>
        </Card>
      )}

      {uploads.length > 0 && (
        <Card>
          <CardHeader icon={<FileUp />} title="Files for this post" />
          <CardBody className="grid gap-4">
            {uploads.map((u) => (
              <Field key={u.key} label={u.label} htmlFor={`upload_${u.key}`} hint={u.current ? `Uploaded: ${u.current}` : "PDF, JPG or PNG"} required={u.required}>
                <Input id={`upload_${u.key}`} name={`upload_${u.key}`} type="file" accept={accept} required={u.required && !u.current} className="h-auto py-2" />
              </Field>
            ))}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader icon={<UsersRound />} title="References" description="Two people who can speak about your work." />
        <CardBody className="grid gap-6">
          {Array.from({ length: REFERENCES_NEEDED }, (_, i) => {
            const r = values.references[i];
            const id = `ref${i}`;
            return (
              <fieldset key={i}>
                <legend className="mb-3 text-base font-semibold">Reference {i + 1}</legend>
                <FormGrid>
                  <Field label="Name" htmlFor={`${id}_name`} error={err[`${id}_name`]} required>
                    <Input id={`${id}_name`} name={`${id}_name`} defaultValue={r?.name} placeholder="For example: Prof. Zafar Iqbal" required minLength={2} maxLength={120} aria-invalid={!!err[`${id}_name`]} />
                  </Field>
                  <Field label="Email" htmlFor={`${id}_email`} error={err[`${id}_email`]} required>
                    <Input id={`${id}_email`} name={`${id}_email`} type="email" defaultValue={r?.email} placeholder="name@example.com" required aria-invalid={!!err[`${id}_email`]} />
                  </Field>
                  <Field label="Position and organisation" htmlFor={`${id}_organisation`} className="sm:col-span-2">
                    <Input id={`${id}_organisation`} name={`${id}_organisation`} defaultValue={[r?.designation, r?.organisation].filter(Boolean).join(", ")} placeholder="For example: Professor of Physics, Quaid-i-Azam University" maxLength={300} />
                  </Field>
                </FormGrid>
              </fieldset>
            );
          })}
        </CardBody>
      </Card>

      <div className="grid gap-4 rounded-xl border border-line bg-white p-5">
        <Checkbox
          name="consent"
          defaultChecked={values.consent}
          required
          label="My information is true, and Daanish University may store and process it for recruitment."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={submitting} aria-busy={submitting}>
            {submitting ? "Submitting…" : "Submit application"}
          </Button>
          <p className="text-sm text-muted">You can&apos;t change it after you submit.</p>
        </div>
        <SaveStatus state={submitting ? { status: "idle" } : state} />
      </div>
    </form>
  );
}
