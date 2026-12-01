import { Building2, ClipboardList, FileText, GraduationCap, ListChecks, Paperclip } from "lucide-react";
import type { jdTemplates } from "@/lib/db/schema";
import { DOCUMENT_KINDS } from "@/lib/constants";
import { saveJdTemplateAction } from "@/actions/admin";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/ui/field";
import { Wizard } from "@/components/ui/wizard";

/** A4: a job description template, created or edited step by step in a popup. */
export function JdTemplateWizard({ t }: { t?: typeof jdTemplates.$inferSelect }) {
  const c = t?.content;
  const id = (name: string) => `jt-${t?.id ?? "new"}-${name}`;
  return (
    <Wizard
      action={saveJdTemplateAction}
      hiddenFields={t ? <input type="hidden" name="templateId" value={t.id} /> : null}
      submitLabel={t ? "Save template" : "Create template"}
      pendingLabel="Saving…"
      reviewDescription="Check the template. Hiring leads can start a job description from it."
      steps={[
        {
          key: "basics",
          title: "Basics",
          description: "What the template is called and which kind of post it is for.",
          icon: <FileText />,
          content: (
            <>
              <Field label="Template name" htmlFor={id("name")} required>
                <Input placeholder="For example: Faculty (teaching and research)" id={id("name")} name="name" defaultValue={t?.name} required minLength={2} />
              </Field>
              <ChoiceCards
                name="type"
                legend="Kind of post"
                required
                defaultValue={t?.type ?? "faculty"}
                options={[
                  { value: "faculty", label: "Faculty", description: "Teaching and research posts.", icon: <GraduationCap /> },
                  { value: "administrative", label: "Administrative", description: "Directors, managers and staff.", icon: <Building2 /> },
                ]}
              />
            </>
          ),
        },
        {
          key: "role",
          title: "The role",
          description: "What the person will do and the skills they need.",
          icon: <ClipboardList />,
          content: (
            <>
              <Field label="Summary" htmlFor={id("summary")}>
                <Textarea placeholder="Two or three sentences about the role" id={id("summary")} name="summary" rows={3} defaultValue={c?.summary} />
              </Field>
              <FormGrid>
                <Field label="Duties" hint="One per line" htmlFor={id("duties")}>
                  <Textarea placeholder="One per line, for example: Teach undergraduate courses" id={id("duties")} name="duties" rows={6} defaultValue={c?.duties.join("\n")} />
                </Field>
                <Field label="Skills" hint="One per line" htmlFor={id("skills")}>
                  <Textarea placeholder="One per line, for example: Teaching" id={id("skills")} name="skills" rows={6} defaultValue={c?.skills.join("\n")} />
                </Field>
              </FormGrid>
            </>
          ),
        },
        {
          key: "requirements",
          title: "Requirements",
          description: "Qualifications and experience a candidate must or should have.",
          icon: <ListChecks />,
          content: (
            <>
              <FormGrid>
                <Field label="Required qualifications" hint="One per line" htmlFor={id("required")}>
                  <Textarea placeholder="One per line, for example: PhD in Mathematics" id={id("required")} name="requiredQualifications" rows={5} defaultValue={c?.requiredQualifications.join("\n")} />
                </Field>
                <Field label="Preferred qualifications" hint="One per line" htmlFor={id("preferred")}>
                  <Textarea placeholder="One per line, for example: Postdoctoral experience" id={id("preferred")} name="preferredQualifications" rows={5} defaultValue={c?.preferredQualifications.join("\n")} />
                </Field>
              </FormGrid>
              <Field label="Experience" htmlFor={id("experience")}>
                <Input placeholder="For example: 3 years of teaching after the PhD" id={id("experience")} name="experience" defaultValue={c?.experience} />
              </Field>
            </>
          ),
        },
        {
          key: "documents",
          title: "Documents",
          description: "What candidates must upload with their application.",
          icon: <Paperclip />,
          content: (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink">Documents to upload</legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {DOCUMENT_KINDS.filter((d) => d.value !== "other").map((d) => (
                  <Checkbox key={d.value} name="requiredDocuments" value={d.value} label={d.label} defaultChecked={c?.requiredDocuments.includes(d.value)} />
                ))}
              </div>
            </fieldset>
          ),
        },
      ]}
    />
  );
}
