import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProfile, profileDocuments } from "@/lib/candidate";
import { DOCUMENT_KINDS, GENDERS, PROVINCES, TIMEZONES } from "@/lib/constants";
import { formatBytes, formatShortDate } from "@/lib/format";
import { ACCEPT_ATTR, maxUploadBytes } from "@/lib/uploads";
import { deleteProfileDocumentAction, saveSectionAction, savePersonalAction, uploadProfileDocumentAction } from "@/actions/candidate";
import { PageHeader } from "@/components/ui/page-header";
import { BookOpenText, BriefcaseBusiness, FileText, FolderOpen, GraduationCap, Upload, UserRound, UsersRound } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { StepSections } from "@/components/ui/step-sections";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DocumentList } from "@/components/applications/profile-view";
import { PersonalForm } from "@/components/candidate/personal-form";
import { EducationEditor, ExperienceEditor, PublicationEditor, ReferenceEditor } from "@/components/candidate/profile-sections";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requireUser(["candidate"]);
  const p = await getProfile(user.id);
  const docs = await profileDocuments(user.id);
  const limitMb = await maxUploadBytes() / 1024 / 1024;

  const count = (n: number, one: string, many: string) => (n === 0 ? "None yet" : `${n} ${n === 1 ? one : many}`);

  return (
    <>
      <PageHeader
        title="My profile"
        description="One profile for every application. You can keep editing it; each application keeps a copy of your profile as it was when you submitted."
      />
      <StepSections
        sections={[
          {
            id: "personal",
            label: "Personal details",
            icon: <UserRound />,
            done: !!p.cnic && !!p.dateOfBirth,
            hint: p.cnic && p.dateOfBirth ? "Complete" : "Not complete yet",
            content: (
              <Card>
                <CardHeader icon={<UserRound />} title="Personal details" description="Who you are and how DU can reach you." />
                <CardBody>
                  <PersonalForm
                    action={savePersonalAction}
                    genders={GENDERS}
                    provinces={PROVINCES}
                    timezones={TIMEZONES}
                    values={{
                      name: user.name,
                      email: user.email,
                      phone: user.phone,
                      cnic: p.cnic,
                      dateOfBirth: p.dateOfBirth,
                      gender: p.gender,
                      domicile: p.domicile,
                      province: p.province,
                      address: p.address,
                      city: p.city,
                      country: p.country,
                      timezone: p.timezone,
                      researchInterests: p.researchInterests,
                    }}
                  />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "education",
            label: "Qualifications",
            icon: <GraduationCap />,
            done: p.education.length > 0,
            hint: count(p.education.length, "qualification", "qualifications"),
            content: (
              <Card>
                <CardHeader icon={<GraduationCap />} title="Qualifications" description="Institution, degree, year and grade or CGPA." />
                <CardBody>
                  <EducationEditor rows={p.education} action={saveSectionAction} />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "experience",
            label: "Experience",
            icon: <BriefcaseBusiness />,
            done: p.experience.length > 0,
            hint: count(p.experience.length, "job", "jobs"),
            content: (
              <Card>
                <CardHeader icon={<BriefcaseBusiness />} title="Experience" description="Employer, designation, dates and duties." />
                <CardBody>
                  <ExperienceEditor rows={p.experience} action={saveSectionAction} />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "publications",
            label: "Publications",
            icon: <BookOpenText />,
            done: p.publications.length > 0,
            hint: count(p.publications.length, "publication", "publications"),
            content: (
              <Card>
                <CardHeader
                  icon={<BookOpenText />}
                  title="Research and publications"
                  description="List every author in order and give your own position, so reviewers can see your contribution."
                />
                <CardBody>
                  <PublicationEditor rows={p.publications} action={saveSectionAction} />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "references",
            label: "References",
            icon: <UsersRound />,
            done: p.references.length > 0,
            hint: count(p.references.length, "referee", "referees"),
            content: (
              <Card>
                <CardHeader icon={<UsersRound />} title="References" description="People DU can contact about your work." />
                <CardBody>
                  <ReferenceEditor rows={p.references} action={saveSectionAction} />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "documents",
            label: "Documents",
            icon: <FolderOpen />,
            done: docs.length > 0,
            hint: count(docs.length, "file", "files"),
            content: (
              <Card>
                <CardHeader
                  icon={<FolderOpen />}
                  title="Documents"
                  description={`PDF, JPG or PNG, up to ${limitMb} MB each. Every file is checked for malware.`}
                  actions={
                    <DialogButton
                      size="sm"
                      label={
                        <>
                          <Upload aria-hidden /> Upload a document
                        </>
                      }
                      title="Upload a document"
                      description={`PDF, JPG or PNG, up to ${limitMb} MB.`}
                      icon={<Upload />}
                    >
                      <ActionForm action={uploadProfileDocumentAction} closeOnSuccess>
                        <ModalBody className="grid gap-4">
                          <Field label="Document type" htmlFor="kind">
                            <Select id="kind" name="kind" defaultValue="cv">
                              {DOCUMENT_KINDS.map((k) => (
                                <option key={k.value} value={k.value}>
                                  {k.label}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Description" htmlFor="label" hint="Optional, such as MS degree">
                            <Input placeholder="For example: Teaching portfolio" id="label" name="label" />
                          </Field>
                          <Field label="File" htmlFor="file" required>
                            <Input id="file" name="file" type="file" accept={ACCEPT_ATTR} required className="h-auto py-2" />
                          </Field>
                          <div className="flex justify-end">
                            <SubmitButton pendingText="Uploading…">
                              <Upload aria-hidden /> Upload
                            </SubmitButton>
                          </div>
                        </ModalBody>
                      </ActionForm>
                    </DialogButton>
                  }
                />
                {docs.length === 0 ? (
                  <CardBody>
                    <p className="flex items-center gap-2 text-muted">
                      <FileText className="size-4 shrink-0" aria-hidden /> No documents yet. Most posts need your CV, degrees and CNIC copy.
                    </p>
                  </CardBody>
                ) : (
                  <ul className="divide-y divide-hairline">
                    {docs.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <DocumentList docs={[d]} />
                          <p className="mt-1 text-sm text-muted">
                            {formatBytes(d.size)} · uploaded {formatShortDate(d.createdAt)}
                          </p>
                        </div>
                        <ActionForm action={deleteProfileDocumentAction} showSuccess={false}>
                          <input type="hidden" name="id" value={d.id} />
                          <ConfirmButton question="Remove this file?" confirmText="Remove">
                            Remove
                          </ConfirmButton>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}
