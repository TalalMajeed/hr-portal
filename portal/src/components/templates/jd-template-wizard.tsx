import { Building2, ClipboardList, FileText, GraduationCap, ListChecks, Paperclip } from "lucide-react";
import type { jdTemplates } from "@/lib/db/schema";
import { DOCUMENT_KINDS } from "@/lib/constants";
import { saveJdTemplateAction } from "@/actions/admin";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/ui/field";
import { ListInput } from "@/components/ui/list-input";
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
                <Field label="Duties" htmlFor={id("duties")}>
                  <ListInput id={id("duties")} name="duties" itemLabel="duty" items={(c?.duties ?? []).map((label) => ({ label }))} placeholder="For example: Teach undergraduate courses" reviewLabel="Duties" />
                </Field>
                <Field label="Skills" htmlFor={id("skills")}>
                  <ListInput id={id("skills")} name="skills" itemLabel="skill" items={(c?.skills ?? []).map((label) => ({ label }))} placeholder="For example: Teaching" reviewLabel="Skills" />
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
                <Field label="Required qualifications" htmlFor={id("required")}>
                  <ListInput id={id("required")} name="requiredQualifications" itemLabel="qualification" items={(c?.requiredQualifications ?? []).map((label) => ({ label }))} placeholder="For example: PhD in Mathematics" reviewLabel="Required qualifications" />
                </Field>
                <Field label="Preferred qualifications" htmlFor={id("preferred")}>
                  <ListInput id={id("preferred")} name="preferredQualifications" itemLabel="qualification" items={(c?.preferredQualifications ?? []).map((label) => ({ label }))} placeholder="For example: Postdoctoral experience" reviewLabel="Preferred qualifications" />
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
