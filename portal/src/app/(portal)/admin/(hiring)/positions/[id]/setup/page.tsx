import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, CircleDashed, ClipboardList, FileText, LayoutTemplate, ListChecks, ScrollText, Send, SlidersHorizontal } from "lucide-react";
import { db } from "@/lib/db";
import { jdTemplates, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { positionForPage } from "@/lib/access";
import { APPROVAL_LABELS, DEGREE_LEVELS, DOCUMENT_KINDS, STAFF_ROLES } from "@/lib/constants";
import { docHistory, EMPTY_JD, EMPTY_RUBRIC, getDoc } from "@/lib/positions";
import { approvalStepAction, saveCriteriaAction, saveJdAction, saveRubricAction, saveTorsAction } from "@/actions/positions";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/field";
import { ListInput } from "@/components/ui/list-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge } from "@/components/ui/badge";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { StepSections, type StepSection } from "@/components/ui/step-sections";
import { CriteriaEditor } from "@/components/positions/criteria-editor";
import { RubricEditor } from "@/components/positions/rubric-editor";
import { VersionHistory } from "@/components/positions/version-history";

export const metadata: Metadata = { title: "ToRs, JD and criteria" };

function NoteField({ id }: { id: string }) {
  return (
    <Field label="What changed" htmlFor={id} hint="Optional. Saved with the version history.">
      <Input id={id} name="note" placeholder="For example: Added a second duty" />
    </Field>
  );
}

export default async function SetupPage({ params }: PageProps<"/admin/positions/[id]/setup">) {
  const user = await requireUser(STAFF_ROLES);
  const p = await positionForPage(user, (await params).id);
  const torP = await getDoc(p.id, "tor_position");
  const torC = await getDoc(p.id, "tor_committee");
  const jd = (await getDoc(p.id, "jd")) ?? { ...EMPTY_JD, _version: 0 };
  const criteria = await getDoc(p.id, "criteria");
  const rubric = await getDoc(p.id, "rubric");
  const templates = await db.select().from(jdTemplates);
  const history = await docHistory(p.id);
  const names = new Map((await db.select({ id: users.id, name: users.name }).from(users)).map((u) => [u.id, u.name]));
  const { _version: _rv, ...rubricContent } = rubric ?? { ...EMPTY_RUBRIC, _version: 0 };
  void _rv;
  const locked = user.role === "board";

  const torVersion = Math.max(torP?._version ?? 0, torC?._version ?? 0);
  const torDone = !!(torP?.body.trim() && torC?.body.trim());
  const jdDone = jd.duties.length > 0 && jd.requiredQualifications.length > 0;
  const criteriaCount = criteria?.items.length ?? 0;
  const rubricCount = Object.values(rubricContent).reduce((n, items) => n + items.length, 0);
  const canSend = ["draft", "returned"].includes(p.approvalStatus);
  const approval = APPROVAL_LABELS[p.approvalStatus];
  const typeTemplates = templates.filter((t) => t.type === p.type);
  const offered = typeTemplates.length ? typeTemplates : templates;

  const checklist: [string, boolean, string, string][] = [
    ["Terms of Reference", torDone, torDone ? `Version ${torVersion}` : "Write both the position and the committee ToRs", "#tors"],
    ["Job description", jdDone, jdDone ? `${jd.duties.length} duties, ${jd.requiredQualifications.length} required qualifications` : "Needs duties and required qualifications", "#jd"],
    ["Eligibility criteria", criteriaCount > 0, criteriaCount ? `${criteriaCount} criteria` : "Optional, but applications are not checked without them", "#criteria"],
    ["Evaluation rubric", rubricCount > 0, rubricCount ? `${rubricCount} scoring criteria across the rounds` : "Optional now. Reviewers and panels score against it.", "#rubric"],
  ];

  const sections: StepSection[] = [
    {
      id: "tors",
      label: "ToRs",
      icon: <ScrollText />,
      done: torDone,
      hint: torVersion ? `Version ${torVersion}` : "Not written yet",
      content: (
        <Card>
          <CardHeader
            title="Terms of Reference"
            description="For the position and for its interview committee (A3)."
            icon={<ScrollText />}
            actions={
              <>
                <Badge>v{torVersion}</Badge>
                <VersionHistory positionId={p.id} kinds={["tor_position", "tor_committee"]} history={history} names={names} />
              </>
            }
          />
          <CardBody>
            <ActionForm action={saveTorsAction} className="grid gap-5">
              <input type="hidden" name="id" value={p.id} />
              <fieldset disabled={locked} className="grid min-w-0 gap-5">
                <Field label="Position ToRs" htmlFor="tor_position" hint="What the post holder is responsible for">
                  <Textarea placeholder="For example: Teach undergraduate courses, supervise research and report to the Dean of Sciences" id="tor_position" name="tor_position" rows={6} defaultValue={torP?.body} />
                </Field>
                <Field label="Interview committee ToRs" htmlFor="tor_committee" hint="How the committee works">
                  <Textarea placeholder="For example: Shortlist against the criteria, interview each candidate and recommend in order of merit" id="tor_committee" name="tor_committee" rows={6} defaultValue={torC?.body} />
                </Field>
                <NoteField id="tor-note" />
              </fieldset>
              <div>
                <SubmitButton>Save ToRs</SubmitButton>
              </div>
            </ActionForm>
          </CardBody>
        </Card>
      ),
    },
    {
      id: "jd",
      label: "Job description",
      icon: <FileText />,
      done: jdDone,
      hint: jd._version ? `Version ${jd._version}` : "Not written yet",
      content: (
        <Card>
          <CardHeader
            title="Job description"
            description="Duties, qualifications, experience, skills and the documents applicants must upload (A4)."
            icon={<FileText />}
            actions={
              <>
                <Badge>v{jd._version}</Badge>
                <VersionHistory positionId={p.id} kinds={["jd"]} history={history} names={names} />
                {offered.length > 0 && (
                  <DialogButton
                    variant="secondary"
                    size="sm"
                    label={
                      <>
                        <LayoutTemplate aria-hidden /> Use a template
                      </>
                    }
                    title="Start from a template"
                    description="Replaces the job description below with the template. The current text stays in the version history."
                    icon={<LayoutTemplate />}
                    modalSize="lg"
                  >
                    <ModalBody>
                      <ActionForm action={saveJdAction} className="grid gap-5" closeOnSuccess>
                        <input type="hidden" name="id" value={p.id} />
                        <ChoiceCards
                          name="templateId"
                          legend="Template"
                          required
                          options={offered.map((t) => ({
                            value: String(t.id),
                            label: t.name,
                            description: `${t.content.duties.length} duties, ${t.content.requiredQualifications.length} required qualifications`,
                            icon: <LayoutTemplate />,
                          }))}
                        />
                        <div>
                          <SubmitButton pendingText="Applying…">Use this template</SubmitButton>
                        </div>
                      </ActionForm>
                    </ModalBody>
                  </DialogButton>
                )}
              </>
            }
          />
          <CardBody>
            <ActionForm action={saveJdAction} className="grid gap-5">
              <input type="hidden" name="id" value={p.id} />
              <Field label="Summary" htmlFor="summary">
                <Textarea placeholder="Two or three sentences about the role" id="summary" name="summary" rows={3} defaultValue={jd.summary} />
              </Field>
              <FormGrid>
                <Field label="Duties" htmlFor="duties">
                  <ListInput id="duties" name="duties" itemLabel="duty" items={jd.duties.map((label) => ({ label }))} placeholder="For example: Teach undergraduate courses" />
                </Field>
                <Field label="Skills" htmlFor="skills">
                  <ListInput id="skills" name="skills" itemLabel="skill" items={jd.skills.map((label) => ({ label }))} placeholder="For example: Teaching" />
                </Field>
                <Field label="Required qualifications" htmlFor="requiredQualifications">
                  <ListInput id="requiredQualifications" name="requiredQualifications" itemLabel="qualification" items={jd.requiredQualifications.map((label) => ({ label }))} placeholder="For example: PhD in Mathematics" />
                </Field>
                <Field label="Preferred qualifications" htmlFor="preferredQualifications">
                  <ListInput id="preferredQualifications" name="preferredQualifications" itemLabel="qualification" items={jd.preferredQualifications.map((label) => ({ label }))} placeholder="For example: Postdoctoral experience" />
                </Field>
              </FormGrid>
              <Field label="Experience" htmlFor="experience">
                <Textarea placeholder="For example: 3 years of teaching after the PhD" id="experience" name="experience" rows={2} defaultValue={jd.experience} />
              </Field>
              <fieldset className="min-w-0">
                <legend className="text-sm font-medium text-ink">Documents applicants must upload</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {DOCUMENT_KINDS.filter((d) => d.value !== "other").map((d) => (
                    <Checkbox key={d.value} name="requiredDocuments" value={d.value} label={d.label} defaultChecked={jd.requiredDocuments.includes(d.value)} />
                  ))}
                </div>
              </fieldset>
              <NoteField id="jd-note" />
              <div>
                <SubmitButton>Save job description</SubmitButton>
              </div>
            </ActionForm>
          </CardBody>
        </Card>
      ),
    },
    {
      id: "criteria",
      label: "Eligibility criteria",
      icon: <ListChecks />,
      done: criteriaCount > 0,
      hint: criteriaCount ? `${criteriaCount} added` : "None yet",
      content: (
        <Card>
          <CardHeader
            title="Eligibility criteria"
            description="Checked automatically when a candidate submits (A6, C6). Only mandatory criteria decide eligibility."
            icon={<ListChecks />}
            actions={
              <>
                <Badge>v{criteria?._version ?? 0}</Badge>
                <VersionHistory positionId={p.id} kinds={["criteria"]} history={history} names={names} />
              </>
            }
          />
          <CardBody>
            <ActionForm action={saveCriteriaAction} className="grid gap-5">
              <input type="hidden" name="id" value={p.id} />
              <CriteriaEditor initial={criteria?.items ?? []} degreeLevels={DEGREE_LEVELS} documentKinds={DOCUMENT_KINDS} />
              <Field label="When a candidate doesn't meet a mandatory criterion" htmlFor="eligibilityMode">
                <Select id="eligibilityMode" name="eligibilityMode" defaultValue={p.eligibilityMode}>
                  <option value="flag">Let the application through, flagged</option>
                  <option value="block">Block the application</option>
                </Select>
              </Field>
              <NoteField id="criteria-note" />
              <div>
                <SubmitButton>Save criteria</SubmitButton>
              </div>
            </ActionForm>
          </CardBody>
        </Card>
      ),
    },
    {
      id: "rubric",
      label: "Rubric",
      icon: <SlidersHorizontal />,
      done: rubricCount > 0,
      hint: rubricCount ? `${rubricCount} scoring criteria` : "None yet",
      content: (
        <Card>
          <CardHeader
            title="Evaluation rubric"
            description="Defined now so the same rubric follows the position to shortlisting, interviews, talks and second rounds (A7)."
            icon={<SlidersHorizontal />}
            actions={
              <>
                <Badge>v{rubric?._version ?? 0}</Badge>
                <VersionHistory positionId={p.id} kinds={["rubric"]} history={history} names={names} />
              </>
            }
          />
          <CardBody>
            <ActionForm action={saveRubricAction} className="grid gap-5">
              <input type="hidden" name="id" value={p.id} />
              <RubricEditor initial={rubricContent} />
              <NoteField id="rubric-note" />
              <div>
                <SubmitButton>Save rubric</SubmitButton>
              </div>
            </ActionForm>
          </CardBody>
        </Card>
      ),
    },
    {
      id: "approval",
      label: "Send for approval",
      icon: <Send />,
      done: !canSend,
      hint: approval.label,
      content: (
        <Card>
          <CardHeader
            title="Send for approval"
            description="The hiring lead drafts, HR reviews, then the Executive Director approves."
            icon={<ClipboardList />}
            actions={<Badge tone={approval.tone}>{approval.label}</Badge>}
          />
          <CardBody className="grid gap-5">
            <ul className="grid gap-2">
              {checklist.map(([label, ok, detail, href]) => (
                <li key={label} className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5">
                  {ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-ink">{label}</p>
                    <p className="text-sm text-muted">{detail}</p>
                  </div>
                  {!ok && (
                    <a href={href} className="shrink-0 text-sm font-medium">
                      Fill in
                    </a>
                  )}
                </li>
              ))}
            </ul>
            {canSend ? (
              <ActionForm action={approvalStepAction} className="grid gap-4">
                <input type="hidden" name="id" value={p.id} />
                {p.approvalStatus === "returned" && <Notice tone="warning">This position was returned for changes. Update it, then send it again.</Notice>}
                <Field label="Note for HR" htmlFor="approval-comment" hint="Optional">
                  <Textarea id="approval-comment" name="comment" rows={2} placeholder="For example: Needed before the Fall 2027 intake" />
                </Field>
                <div>
                  <SubmitButton name="step" value="submit" pendingText="Sending…">
                    <Send aria-hidden /> Send for approval
                  </SubmitButton>
                </div>
              </ActionForm>
            ) : (
              <Notice tone={p.approvalStatus === "approved" ? "success" : "info"}>
                {p.approvalStatus === "approved"
                  ? "Approved. The position can now be advertised from the Advert tab."
                  : p.approvalStatus === "hr_review"
                    ? "With HR for review. You can still correct the documents here."
                    : "With the Executive Director for approval."}{" "}
                <Link href={`/admin/positions/${p.id}`}>See the approval trail</Link>
              </Notice>
            )}
          </CardBody>
        </Card>
      ),
    },
  ];

  return <StepSections sections={sections} />;
}
