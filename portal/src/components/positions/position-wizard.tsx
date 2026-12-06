"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  ClipboardList,
  Crown,
  GraduationCap,
  Landmark,
  PencilLine,
  Plus,
  School,
  Sparkles,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Wizard, type WizardStep } from "@/components/ui/wizard";

type Values = {
  id?: number;
  title: string;
  type: "faculty" | "administrative";
  department: string;
  category: string;
  posts: number;
  grade: string;
  reportingLine: string;
  budgetLine: string;
  justification: string;
  discipline: string;
  rank: string;
  researchArea: string;
  teachingAreas: string;
  hiringLeadId: number | null;
};

export type PositionWizardData = {
  departments: { name: string; kind: string }[];
  grades: string[];
  ranks: string[];
  leads: { id: number; name: string; designation: string }[];
  showLead: boolean;
};

/** The value of the Other choice; the rank itself comes from the rankOther field. */
const OTHER_RANK = "other";

const RANK_ICONS: Record<string, ReactNode> = {
  Lecturer: <BookOpen />,
  "Assistant Professor": <School />,
  "Associate Professor": <Award />,
  Professor: <Crown />,
  "Founding Faculty": <Sparkles />,
};

/** A1 and A5 as a guided sequence: kind of post, the post itself, faculty details, reporting and budget, review. */
export function PositionWizard({ action, values = {}, data }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; values?: Partial<Values>; data: PositionWizardData }) {
  const [type, setType] = useState<"faculty" | "administrative">(values.type ?? "faculty");
  const editing = !!values.id;
  const depts = data.departments.filter((d) => d.kind === type);
  const customRank = !!values.rank && !data.ranks.includes(values.rank);

  const steps: WizardStep[] = [
    {
      key: "kind",
      title: "Kind of post",
      description: "This decides which details we ask for next.",
      icon: <Briefcase />,
      content: (
        <ChoiceCards
          name="type"
          legend="What kind of position is it?"
          required
          value={type}
          onChange={(v) => setType(v as "faculty" | "administrative")}
          options={[
            { value: "faculty", label: "Faculty", description: "Teaching and research posts in any discipline, from lecturer to professor.", icon: <GraduationCap /> },
            { value: "administrative", label: "Administrative", description: "Directors, managers and staff who run the university.", icon: <Building2 /> },
          ]}
        />
      ),
    },
    {
      key: "post",
      title: "The post",
      description: "What the position is called and where it sits.",
      icon: <ClipboardList />,
      content: (
        <>
          <Field label="Position title" htmlFor="pw-title" required>
            <Input id="pw-title" name="title" defaultValue={values.title} placeholder={type === "faculty" ? "For example: Founding Faculty, Mathematics" : "For example: Director Finance"} required minLength={3} />
          </Field>
          <FormGrid>
            <Field label={type === "faculty" ? "Department or discipline" : "Department"} htmlFor="pw-department" required>
              <Input id="pw-department" name="department" list="pw-departments" defaultValue={values.department} placeholder={type === "faculty" ? "For example: Mathematics" : "For example: Finance"} required />
              <datalist id="pw-departments">
                {depts.map((d) => (
                  <option key={d.name} value={d.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Grade or pay band" htmlFor="pw-grade" required hint="Internal: candidates never see it">
              <Input id="pw-grade" name="grade" list="pw-grades" defaultValue={values.grade} placeholder="For example: BPS-18" required />
              <datalist id="pw-grades">
                {data.grades.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </Field>
            <Field label="Number of posts" htmlFor="pw-posts" required hint="Internal: candidates never see it">
              <Input id="pw-posts" name="posts" type="number" inputMode="numeric" min={1} max={50} defaultValue={values.posts ?? 1} placeholder="1" required />
            </Field>
          </FormGrid>
          {type === "administrative" ? (
            <ChoiceCards
              name="category"
              legend="Level"
              compact
              columns={3}
              defaultValue={values.category && values.category !== "Faculty" ? values.category : "Manager"}
              options={[
                { value: "Director", label: "Director", icon: <Landmark /> },
                { value: "Manager", label: "Manager", icon: <UserCog /> },
                { value: "Staff", label: "Staff", icon: <Users /> },
              ]}
            />
          ) : (
            <input type="hidden" name="category" value="Faculty" />
          )}
        </>
      ),
    },
    ...(type === "faculty"
      ? [
          {
            key: "faculty",
            title: "Faculty details",
            description: "Rank and the areas this person will teach and research.",
            icon: <GraduationCap />,
            content: (
              <>
                <div className="group/rank grid gap-4">
                  <ChoiceCards
                    name="rank"
                    legend="Rank"
                    required
                    compact
                    columns={3}
                    defaultValue={customRank ? OTHER_RANK : values.rank || undefined}
                    options={[
                      ...data.ranks.map((r) => ({ value: r, label: r, icon: RANK_ICONS[r] ?? <GraduationCap /> })),
                      { value: OTHER_RANK, label: "Other", icon: <PencilLine /> },
                    ]}
                  />
                  {/* Shown only while Other is chosen. */}
                  <div className="hidden group-has-[input[value=other]:checked]/rank:block">
                    <Field label="Rank name" htmlFor="pw-rank-other" hint="For a rank that isn't in the list">
                      <Input id="pw-rank-other" name="rankOther" defaultValue={customRank ? values.rank : ""} placeholder="For example: Professor of Practice" maxLength={60} />
                    </Field>
                  </div>
                </div>
                <FormGrid>
                  <Field label="Discipline" htmlFor="pw-discipline">
                    <Input id="pw-discipline" name="discipline" defaultValue={values.discipline} placeholder="For example: Mathematics" />
                  </Field>
                  <Field label="Research area" htmlFor="pw-research">
                    <Input id="pw-research" name="researchArea" defaultValue={values.researchArea} placeholder="For example: Applied mathematics" />
                  </Field>
                </FormGrid>
                <Field label="Teaching areas" htmlFor="pw-teaching">
                  <Input id="pw-teaching" name="teachingAreas" defaultValue={values.teachingAreas} placeholder="For example: Calculus, linear algebra" />
                </Field>
              </>
            ),
          } satisfies WizardStep,
        ]
      : []),
    {
      key: "budget",
      title: "Reporting and budget",
      description: "Who the post reports to, how it is paid for, and why it is needed.",
      icon: <Wallet />,
      content: (
        <>
          <FormGrid>
            <Field label="Reporting line" htmlFor="pw-reporting" hint="Who the post holder reports to">
              <Input id="pw-reporting" name="reportingLine" defaultValue={values.reportingLine} placeholder="For example: Dean of Sciences" />
            </Field>
            <Field label="Budget line" htmlFor="pw-budget">
              <Input id="pw-budget" name="budgetLine" defaultValue={values.budgetLine} placeholder="DU-ACAD-MATH-2026-01" />
            </Field>
          </FormGrid>
          {data.showLead && (
            <Field label="Hiring lead" htmlFor="pw-lead" hint="The dean or manager who drafts the ToRs and proposes the shortlist">
              <Select id="pw-lead" name="hiringLeadId" defaultValue={values.hiringLeadId ?? ""}>
                <option value="">Not assigned yet</option>
                {data.leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.designation ? `, ${l.designation}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Justification" htmlFor="pw-justification" hint="Why the post is needed now. HR and the ED read this when approving." required>
            <Textarea id="pw-justification" name="justification" defaultValue={values.justification} rows={3} placeholder="For example: Needed to teach the first BS Mathematics intake in Fall 2027." required />
          </Field>
        </>
      ),
    },
  ];

  return (
    <Wizard
      action={action}
      steps={steps}
      hiddenFields={values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      submitLabel={editing ? "Save changes" : "Create position request"}
      pendingLabel={editing ? "Saving…" : "Creating…"}
      reviewDescription={editing ? "Check the details, then save." : "Check the details. Next you'll add the ToRs, job description, criteria and rubric, then send it for approval."}
    />
  );
}

/** Button that opens the position wizard in a popup. With `openFromUrl`, a ?new=1 link opens it straight away. */
export function PositionWizardButton({
  action,
  values,
  data,
  label,
  variant = "primary",
  size = "md",
  defaultOpen = false,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  values?: Partial<Values>;
  data: PositionWizardData;
  label?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const router = useRouter();
  const pathname = usePathname();
  const editing = !!values?.id;
  const close = () => {
    setOpen(false);
    if (defaultOpen) router.replace(pathname);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass(variant, size)}>
        {label ?? (
          <>
            <Plus aria-hidden /> New position
          </>
        )}
      </button>
      <Modal
        open={open}
        onClose={close}
        size="lg"
        icon={<Briefcase />}
        title={editing ? "Edit position details" : "New position request"}
      >
        <PositionWizard action={action} values={values} data={data} />
      </Modal>
    </>
  );
}
