import type { Metadata } from "next";
import type { ReactNode } from "react";
import { asc } from "drizzle-orm";
import { Building2, FileText, GraduationCap, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { emailTemplates, jdTemplates } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { formatShortDate } from "@/lib/format";
import { deleteJdTemplateAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { IconTile } from "@/components/ui/card";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { SubmitButton } from "@/components/ui/submit-button";
import { kindAudience, kindIcon } from "@/components/emails/kind-icon";
import { EmailTemplateForm } from "@/components/templates/email-template-form";
import { JdTemplateWizard } from "@/components/templates/jd-template-wizard";

export const metadata: Metadata = { title: "Templates" };

function SectionHeading({ id, icon, title, count, children }: { id: string; icon: ReactNode; title: string; count: number; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <IconTile>{icon}</IconTile>
      <div className="min-w-0">
        <h2 id={id} className="flex flex-wrap items-center gap-2 text-lg font-semibold text-ink">
          {title} <Badge>{count}</Badge>
        </h2>
        <p className="mt-0.5 max-w-[75ch] text-base text-muted">{children}</p>
      </div>
    </div>
  );
}

/** One template as a card: what it is, a short preview, and its actions along the bottom. */
function TemplateCard({ icon, name, badge, lead, preview, meta, actions }: { icon: ReactNode; name: string; badge: ReactNode; lead?: string; preview: string; meta: string; actions: ReactNode }) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-white p-4">
      <div className="flex items-start gap-3">
        <IconTile>{icon}</IconTile>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold leading-6 text-ink" title={name}>
            {name}
          </h3>
          <div className="mt-0.5">{badge}</div>
        </div>
      </div>
      <div className="mt-3 flex-1">
        {lead && <p className="line-clamp-1 text-base font-medium text-ink">{lead}</p>}
        <p className="mt-1 line-clamp-2 text-sm text-muted">{preview || "No text yet."}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
        <span className="text-sm text-muted">{meta}</span>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
    </article>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function TemplatesPage() {
  await requireUser(["super_admin", "hr"]);
  const emails = (await db.select().from(emailTemplates).orderBy(asc(emailTemplates.name))).sort((a, b) => kindAudience(a.key).order - kindAudience(b.key).order);
  const jds = await db.select().from(jdTemplates).orderBy(asc(jdTemplates.name));
  const newJd = (variant: "primary" | "secondary") => (
    <DialogButton
      label={
        <>
          <Plus aria-hidden /> New template
        </>
      }
      variant={variant}
      title="New job description template"
      icon={<FileText />}
      modalSize="lg"
    >
      <JdTemplateWizard />
    </DialogButton>
  );

  return (
    <>
      <PageHeader title="Templates" description="The automatic emails candidates and panel members receive, and the job description templates hiring leads start from." actions={newJd("primary")} />

      <section aria-labelledby="jd-templates" className="grid gap-4">
        <SectionHeading id="jd-templates" icon={<FileText />} title="Job description templates" count={jds.length}>
          A starting point for a position&apos;s job description: summary, duties, qualifications and the documents to upload.
        </SectionHeading>
        {jds.length === 0 ? (
          <EmptyState title="No job description templates yet" action={newJd("secondary")}>
            Create one so hiring leads don&apos;t start every job description from a blank page.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {jds.map((t) => (
              <li key={t.id}>
                <TemplateCard
                  icon={t.type === "faculty" ? <GraduationCap /> : <Building2 />}
                  name={t.name}
                  badge={<Badge tone={t.type === "faculty" ? "teal" : "sand"}>{t.type === "faculty" ? "Faculty" : "Administrative"}</Badge>}
                  preview={t.content.summary || t.content.duties.slice(0, 2).join(". ")}
                  meta={`${count(t.content.duties.length, "duty", "duties")}, ${count(t.content.requiredDocuments.length, "document", "documents")}`}
                  actions={
                    <>
                      <DialogButton
                        label={
                          <>
                            <Trash2 aria-hidden /> Delete
                          </>
                        }
                        variant="danger"
                        size="sm"
                        title="Delete this template?"
                        description={t.name}
                        icon={<Trash2 />}
                        modalSize="sm"
                      >
                        <ModalBody>
                          <ActionForm action={deleteJdTemplateAction} closeOnSuccess className="grid gap-4">
                            <input type="hidden" name="templateId" value={t.id} />
                            <p className="text-base text-ink">Job descriptions already written from it stay as they are. This can&apos;t be undone.</p>
                            <div className="flex justify-end">
                              <SubmitButton variant="danger" pendingText="Deleting…">
                                <Trash2 aria-hidden /> Delete template
                              </SubmitButton>
                            </div>
                          </ActionForm>
                        </ModalBody>
                      </DialogButton>
                      <DialogButton
                        label={
                          <>
                            <Pencil aria-hidden /> Edit
                          </>
                        }
                        variant="secondary"
                        size="sm"
                        title="Edit job description template"
                        description={t.name}
                        icon={<FileText />}
                        modalSize="lg"
                      >
                        <JdTemplateWizard t={t} />
                      </DialogButton>
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="email-templates" className="mt-10 grid gap-4">
        <SectionHeading id="email-templates" icon={<Mail />} title="Email templates" count={emails.length}>
          The portal sends these on its own, so the set is fixed. Edit the wording of any of them. Words in double braces, such as {"{{name}}"} or {"{{position}}"}, are filled in when
          the email is sent.
        </SectionHeading>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {emails.map((t) => (
            <li key={t.key}>
              <TemplateCard
                icon={kindIcon(t.key)}
                name={t.name}
                badge={<Badge>{kindAudience(t.key).label}</Badge>}
                lead={t.subject}
                preview={t.body}
                meta={`Edited ${formatShortDate(t.updatedAt)}`}
                actions={
                  <DialogButton
                    label={
                      <>
                        <Pencil aria-hidden /> Edit
                      </>
                    }
                    variant="secondary"
                    size="sm"
                    title={t.name}
                    description="Automatic email. Changes apply to emails sent from now on."
                    icon={kindIcon(t.key)}
                    modalSize="lg"
                  >
                    <EmailTemplateForm t={t} />
                  </DialogButton>
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
