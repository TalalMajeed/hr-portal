import { saveEmailTemplateAction } from "@/actions/admin";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ModalBody } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";

export function placeholdersOf(subject: string, body: string) {
  return [...new Set(`${subject} ${body}`.match(/\{\{\s*\w+\s*\}\}/g) ?? [])];
}

/** The wording of one automatic email, edited in a popup. */
export function EmailTemplateForm({ t }: { t: { key: string; subject: string; body: string } }) {
  const used = placeholdersOf(t.subject, t.body);
  return (
    <ModalBody>
      <ActionForm action={saveEmailTemplateAction} className="grid gap-4" closeOnSuccess>
        <input type="hidden" name="key" value={t.key} />
        <Field label="Subject" htmlFor={`sub-${t.key}`} required>
          <Input placeholder="For example: Your application for {{position}}" id={`sub-${t.key}`} name="subject" defaultValue={t.subject} required />
        </Field>
        <Field label="Body" htmlFor={`body-${t.key}`} required hint="Words in double braces are filled in when the email is sent. Keep them as they are.">
          <Textarea placeholder="Dear {{name}}, ..." id={`body-${t.key}`} name="body" rows={12} defaultValue={t.body} required minLength={10} />
        </Field>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm text-muted">Placeholders in use:</span>
          {used.length ? used.map((p) => <Badge key={p}>{p}</Badge>) : <span className="text-sm text-muted">none</span>}
        </div>
        <div className="flex justify-end">
          <SubmitButton>Save template</SubmitButton>
        </div>
      </ActionForm>
    </ModalBody>
  );
}
