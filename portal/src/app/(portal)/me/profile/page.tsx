import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProfile, PERSONAL_FILES, profileDocuments, profileProgress } from "@/lib/candidate";
import { GENDERS, PROVINCES, TIMEZONES } from "@/lib/constants";
import { safeNext } from "@/lib/return-to";
import { maxUploadBytes } from "@/lib/uploads";
import { saveSectionAction, savePersonalAction, uploadProfileFileAction } from "@/actions/candidate";
import { ArrowRight, BookOpenText, BriefcaseBusiness, GraduationCap, UserRound, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { ButtonLink } from "@/components/ui/button";
import { StepSections } from "@/components/ui/step-sections";
import { PersonalForm } from "@/components/candidate/personal-form";
import { FileSlot } from "@/components/candidate/file-slot";
import { EducationEditor, ExperienceEditor, PublicationEditor, ReferenceEditor } from "@/components/candidate/profile-sections";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage({ searchParams }: PageProps<"/me/profile">) {
  const user = await requireUser(["candidate"]);
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : "", "");
  const p = await getProfile(user.id);
  const docs = await profileDocuments(user.id);
  const progress = profileProgress(user, p, docs);
  const limitMb = (await maxUploadBytes()) / 1024 / 1024;
  const files = { upload: uploadProfileFileAction, docs: docs.map((d) => ({ id: d.id, filename: d.filename })), limitMb };
  const latest = (kind: string) => {
    const d = docs.filter((x) => x.kind === kind).sort((a, b) => b.id - a.id)[0];
    return d ? { id: d.id, filename: d.filename } : null;
  };
  const doneIn = (section: string) => progress.items.filter((i) => i.section === section && i.required).every((i) => i.done);
  const count = (n: number, one: string, many: string) => (n === 0 ? "None yet" : `${n} ${n === 1 ? one : many}`);

  return (
    <>
      <PageHeader
        title="My profile"
        description="One profile for every application. Everything saves as you type, and each application keeps a copy of your profile as it was when you submitted."
      />

      {progress.complete ? (
        <Notice tone="success" className="mb-5" title="Your profile is complete">
          {next ? "You can carry on with your application." : "You can now apply for open positions and follow your applications."}
          <div className="mt-3">
            <ButtonLink href={next || "/me"} size="sm">
              {next ? "Continue to my application" : "Go to my dashboard"} <ArrowRight aria-hidden />
            </ButtonLink>
          </div>
        </Notice>
      ) : (
        <Notice tone="info" className="mb-5" title={`${progress.done} of ${progress.total} required steps done`}>
          Fill in each section and upload the documents it asks for. Your <a href="/me">dashboard</a> lists every step and what is left.
        </Notice>
      )}


      <StepSections
        sections={[
          {
            id: "personal",
            label: "Personal details",
            icon: <UserRound />,
            done: doneIn("personal"),
            hint: doneIn("personal") ? "Complete" : "Not complete yet",
            content: (
              <Card>
                <CardHeader icon={<UserRound />} title="Personal details" description="Who you are, how DU can reach you, and your photograph, CNIC copy and CV." />
                <CardBody className="grid gap-6">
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
                  <section className="grid gap-3" aria-labelledby="personal-docs">
                    <h3 id="personal-docs" className="text-base font-semibold text-ink">
                      Documents
                    </h3>
                    {PERSONAL_FILES.map((f) => (
                      <FileSlot
                        key={f.kind}
                        upload={uploadProfileFileAction}
                        kind={f.kind}
                        title={f.label}
                        formats={f.formats}
                        note={f.note}
                        current={latest(f.kind)}
                        photo={f.kind === "photo"}
                        limitMb={limitMb}
                      />
                    ))}
                  </section>
                </CardBody>
              </Card>
            ),
          },
          {
            id: "education",
            label: "Qualifications",
            icon: <GraduationCap />,
            done: doneIn("education"),
            hint: count(p.education.length, "qualification", "qualifications"),
            content: (
              <Card>
                <CardHeader icon={<GraduationCap />} title="Qualifications" description="Institution, degree, year and grade or CGPA, with the degree certificate for each." />
                <CardBody>
                  <EducationEditor rows={p.education} action={saveSectionAction} files={files} />
                </CardBody>
              </Card>
            ),
          },
          {
            id: "experience",
            label: "Experience",
            icon: <BriefcaseBusiness />,
            done: p.experience.length > 0 && doneIn("experience"),
            hint: count(p.experience.length, "job", "jobs"),
            content: (
              <Card>
                <CardHeader icon={<BriefcaseBusiness />} title="Experience" description="Employer, designation, dates and duties, with the experience letter for each job." />
                <CardBody>
                  <ExperienceEditor rows={p.experience} action={saveSectionAction} files={files} />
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
                  description="Optional. List every author in order and give your own position, so reviewers can see your contribution."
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
                <CardHeader icon={<UsersRound />} title="References" description="Optional. People DU can contact about your work." />
                <CardBody>
                  <ReferenceEditor rows={p.references} action={saveSectionAction} />
                </CardBody>
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}
