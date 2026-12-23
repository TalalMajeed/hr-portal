import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { adverts, applications, positions, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { closeExpiredAdverts } from "@/lib/adverts";
import { facultyRanks } from "@/lib/positions";
import { closingDate, isRolling } from "@/lib/closing";
import { approvalsRequired } from "@/lib/workflow";
import { DEPARTMENTS, GRADES, STAFF_ROLES, STAGES } from "@/lib/constants";
import { Megaphone, Plus } from "lucide-react";
import { quickAdvertAction } from "@/actions/adverts";
import { QuickAdvertForm } from "@/components/positions/quick-advert-form";
import { DialogButton } from "@/components/ui/modal";
import { createPositionAction } from "@/actions/positions";
import { PositionWizardButton } from "@/components/positions/position-wizard";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";
import { Input, Select } from "@/components/ui/field";
import { ApprovalBadge, AdvertBadge } from "@/components/ui/status-badge";
import { StageLabel } from "@/components/ui/stage-tracker";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Positions" };

export default async function PositionsPage({ searchParams }: PageProps<"/admin/positions">) {
  const user = await requireUser(STAFF_ROLES);
  await closeExpiredAdverts();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const type = typeof sp.type === "string" ? sp.type : "";
  const stage = typeof sp.stage === "string" ? sp.stage : "";
  const status = typeof sp.status === "string" ? sp.status : "open";

  const where: SQL[] = [];
  const visible = await visiblePositionIds(user);
  if (visible) where.push(visible.length ? inArray(positions.id, visible) : sql`false`);
  if (q) where.push(or(ilike(positions.title, `%${q}%`), ilike(positions.code, `%${q}%`), ilike(positions.department, `%${q}%`))!);
  if (type === "faculty" || type === "administrative") where.push(eq(positions.type, type));
  if (stage) where.push(eq(positions.stage, Number(stage) as 1));
  if (status === "open") where.push(eq(positions.status, "active"));
  else if (status) where.push(eq(positions.status, status as "active"));

  const rows = (await db
    .select({
      p: positions,
      advertStatus: adverts.status,
      closingAt: adverts.closingAt,
      apps: sql<number>`(select count(*)::int from ${applications} where ${applications.positionId} = ${positions.id} and ${applications.status} != 'draft')`,
    })
    .from(positions)
    .leftJoin(adverts, eq(adverts.positionId, positions.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(positions.status), desc(positions.updatedAt))
    );

  const approvals = await approvalsRequired();
  const canCreate = ["super_admin", "hr", "hiring_lead"].includes(user.role);
  const leads = canCreate ? await db.select({ id: users.id, name: users.name, designation: users.designation }).from(users).where(eq(users.role, "hiring_lead")) : [];
  const wizardData = { departments: [...DEPARTMENTS], grades: GRADES, ranks: await facultyRanks(), leads, showLead: user.role !== "hiring_lead" };
  // With approvals off, HR and the super admin write the ad straight away instead of a position request.
  const quick = !approvals && ["super_admin", "hr"].includes(user.role);
  const button = (open: boolean) =>
    !canCreate ? undefined : quick ? (
      <DialogButton
        defaultOpen={open}
        modalSize="lg"
        icon={<Megaphone />}
        title="New position"
        description="Write the ad and publish it. You can change it later."
        label={
          <>
            <Plus aria-hidden /> New position
          </>
        }
      >
        <QuickAdvertForm action={quickAdvertAction} areas={DEPARTMENTS.map((d) => d.name)} />
      </DialogButton>
    ) : (
      <PositionWizardButton action={createPositionAction} data={wizardData} defaultOpen={open} />
    );
  const newButton = button(sp.new === "1");
  // The empty state repeats the button; only the header one opens itself from a ?new=1 link.
  const emptyButton = button(false);

  return (
    <>
      <PageHeader
        title="Positions"
        description="Every position and the stage it has reached."
        actions={newButton}
      />
      <Form action="/admin/positions" className="mb-5 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_1fr_auto]">
        <Input name="q" defaultValue={q} placeholder="Search title, code or department" aria-label="Search" />
        <Select name="type" defaultValue={type} aria-label="Type">
          <option value="">All types</option>
          <option value="faculty">Faculty</option>
          <option value="administrative">Administrative</option>
        </Select>
        <Select name="stage" defaultValue={stage} aria-label="Stage">
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s.n} value={s.n}>
              {s.n}. {s.name}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status} aria-label="Status">
          <option value="open">Active</option>
          <option value="">All</option>
          <option value="on_hold">On hold</option>
          <option value="filled">Filled</option>
          <option value="withdrawn">Withdrawn</option>
        </Select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </Form>

      {rows.length === 0 ? (
        <EmptyState title={q || type || stage ? "No positions match these filters" : "No positions yet"} action={emptyButton}>
          {q || type || stage ? "Try clearing a filter." : "Press New position to write the first ad."}
        </EmptyState>
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Position</TH>
              <TH>Stage</TH>
              {approvals && <TH>Approval</TH>}
              <TH>Advert</TH>
              <TH className="text-right">Applications</TH>
            </tr>
          </THead>
          <tbody>
            {rows.map(({ p, advertStatus, closingAt, apps }) => (
              <TR key={p.id} href={`/admin/positions/${p.id}`}>
                <TD className="min-w-64">
                  <Link href={`/admin/positions/${p.id}`} className="font-semibold no-underline hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {p.code} · {p.department} · {p.type === "faculty" ? "Faculty" : "Administrative"}
                  </p>
                  {p.status !== "active" && <Badge className="mt-1">{p.status === "on_hold" ? "On hold" : p.status}</Badge>}
                </TD>
                <TD>
                  <StageLabel stage={p.stage} />
                </TD>
                {approvals && (
                  <TD>
                    <ApprovalBadge status={p.approvalStatus} />
                  </TD>
                )}
                <TD className="whitespace-nowrap">
                  {advertStatus ? (
                    <>
                      <AdvertBadge status={advertStatus} />
                      {closingAt && <p className="mt-1 text-sm text-muted">{isRolling(closingAt) ? closingDate(closingAt) : `Closes ${closingDate(closingAt)}`}</p>}
                    </>
                  ) : (
                    <span className="text-muted">None</span>
                  )}
                </TD>
                <TD className="text-right tabular-nums">{apps}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
