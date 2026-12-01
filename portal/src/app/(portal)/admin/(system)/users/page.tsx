import type { Metadata } from "next";
import Form from "next/form";
import { and, asc, eq, ilike, max, ne, or, type SQL } from "drizzle-orm";
import { BookOpen, Link2, Search, Settings2, UserCheck, Users, UserX } from "lucide-react";
import { db } from "@/lib/db";
import { authSessions, users, type Role } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { DEPARTMENTS, ROLE_LABELS } from "@/lib/constants";
import { formatShortDate } from "@/lib/format";
import { createUserAction } from "@/actions/admin";
import { PageHeader } from "@/components/ui/page-header";
import { Input, Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconTile } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { Stat, StatGrid } from "@/components/ui/stat";
import { TableCard, THead, TH, TR, TD } from "@/components/ui/table";
import { AddUserButton } from "@/components/users/add-user-wizard";
import { UserManage } from "@/components/users/user-manage";
import { ROLE_META, STAFF_ROLE_ORDER } from "@/components/users/roles";

export const metadata: Metadata = { title: "Users and roles" };

type StaffRole = Exclude<Role, "candidate">;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireUser(["super_admin", "hr"]);
  const assignable: StaffRole[] = me.role === "super_admin" ? STAFF_ROLE_ORDER : ["hiring_lead", "reviewer", "panel", "board", "agency"];
  const sp = await searchParams;
  const role = typeof sp.role === "string" ? sp.role : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const where: SQL[] = [ne(users.role, "candidate")];
  if (role) where.push(eq(users.role, role as Role));
  if (q) where.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.organisation, `%${q}%`))!);
  const rows = await db.select().from(users).where(and(...where)).orderBy(asc(users.role), asc(users.name));
  const everyone = await db.select({ active: users.active, external: users.external }).from(users).where(ne(users.role, "candidate"));
  const lastSeen = new Map((await db.select({ userId: authSessions.userId, at: max(authSessions.createdAt) }).from(authSessions).groupBy(authSessions.userId)).map((r) => [r.userId, r.at]));
  const filtered = !!(q || role);

  return (
    <>
      <PageHeader
        title="Users and roles"
        description="Staff, reviewers, panel members, Board members and agencies. Candidates register themselves."
        actions={
          <>
            <DialogButton
              variant="secondary"
              label={
                <>
                  <BookOpen aria-hidden /> Role guide
                </>
              }
              title="What each role can do"
              description="Pick the smallest role that lets the person do their job."
              icon={<BookOpen />}
              modalSize="lg"
            >
              <ModalBody>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {STAFF_ROLE_ORDER.map((r) => (
                    <li key={r} className="flex items-start gap-3 rounded-xl border border-line p-3">
                      <IconTile>{ROLE_META[r].icon}</IconTile>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-ink">{ROLE_LABELS[r]}</p>
                        <p className="text-sm text-muted">{ROLE_META[r].can}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </ModalBody>
            </DialogButton>
            <AddUserButton action={createUserAction} roles={assignable} departments={DEPARTMENTS.map((d) => d.name)} />
          </>
        }
      />

      <div className="grid gap-4">
        <StatGrid>
          <Stat label="Accounts" value={everyone.length} icon={<Users />} />
          <Stat label="Active" value={everyone.filter((u) => u.active).length} icon={<UserCheck />} tone="success" />
          <Stat label="Secure link, no password" value={everyone.filter((u) => u.external).length} icon={<Link2 />} tone="sand" />
          <Stat label="Deactivated" value={everyone.filter((u) => !u.active).length} icon={<UserX />} tone="neutral" />
        </StatGrid>

        <Form action="/admin/users" className="grid gap-3 rounded-xl border border-line bg-white p-3 sm:grid-cols-[minmax(0,1fr)_minmax(200px,260px)_auto]" role="search">
          <Input name="q" type="search" defaultValue={q} placeholder="Search name, email or organisation" aria-label="Search users" />
          <Select name="role" defaultValue={role} aria-label="Role">
            <option value="">All roles</option>
            {STAFF_ROLE_ORDER.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
          <div className="flex max-w-full flex-wrap gap-2">
            <Button type="submit" variant="secondary">
              <Search aria-hidden /> Search
            </Button>
            {filtered && (
              <ButtonLink href="/admin/users" variant="ghost">
                Clear
              </ButtonLink>
            )}
          </div>
        </Form>

        {rows.length === 0 ? (
          <EmptyState title={filtered ? "Nobody matches that search" : "No accounts yet"}>{filtered ? "Try a different name or clear the role filter." : "Add the first user with the button above."}</EmptyState>
        ) : (
          <TableCard
            title={filtered ? `${rows.length} matching ${rows.length === 1 ? "account" : "accounts"}` : "All accounts"}
            description="Use Manage to change a role, reset a password or switch an account off."
            icon={<Users />}
          >
            <THead>
              <tr>
                <TH>Person</TH>
                <TH className="hidden sm:table-cell">Role</TH>
                <TH className="hidden md:table-cell">Status</TH>
                <TH className="hidden lg:table-cell">Last sign-in</TH>
                <TH className="text-right">
                  <span className="sr-only">Manage</span>
                </TH>
              </tr>
            </THead>
            <tbody>
              {rows.map((u) => {
                const r = u.role as StaffRole;
                const editable = assignable.includes(r) && u.id !== me.id;
                const seen = lastSeen.get(u.id);
                const status = (
                  <>
                    <Badge tone={u.active ? "success" : "neutral"}>{u.active ? "Active" : "Deactivated"}</Badge>
                    {u.external && <Badge tone="sand">Secure link</Badge>}
                    {u.twoFactorEnabled && <Badge tone="teal">Two-step</Badge>}
                  </>
                );
                return (
                  <TR key={u.id}>
                    <TD>
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="hidden sm:block">
                          <IconTile tone={u.active ? "teal" : "neutral"}>{ROLE_META[r].icon}</IconTile>
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">
                            {u.name}
                            {u.id === me.id && <span className="font-normal text-muted"> (you)</span>}
                          </p>
                          <p className="break-all text-sm text-muted">{u.email}</p>
                          {(u.designation || u.organisation) && <p className="text-sm text-muted">{[u.designation, u.organisation].filter(Boolean).join(", ")}</p>}
                          <div className="mt-1.5 flex flex-wrap gap-1.5 md:hidden">
                            <span className="sm:hidden">
                              <Badge tone={ROLE_META[r].tone}>{ROLE_LABELS[r]}</Badge>
                            </span>
                            {status}
                          </div>
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden sm:table-cell">
                      <Badge tone={ROLE_META[r].tone}>{ROLE_LABELS[r]}</Badge>
                    </TD>
                    <TD className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1.5">{status}</div>
                    </TD>
                    <TD className="hidden whitespace-nowrap text-sm text-muted lg:table-cell">
                      {seen ? formatShortDate(seen) : "Not yet"}
                      <span className="block">Added {formatShortDate(u.createdAt)}</span>
                    </TD>
                    <TD className="text-right">
                      {editable ? (
                        <DialogButton
                          variant="secondary"
                          size="sm"
                          label={
                            <>
                              <Settings2 aria-hidden /> Manage
                            </>
                          }
                          title={u.name}
                          description={`${ROLE_LABELS[r]} · ${u.email}`}
                          icon={ROLE_META[r].icon}
                          modalSize="lg"
                        >
                          <UserManage user={u} assignable={assignable} linkUrl={u.external && u.accessToken ? appUrl(`/x/${u.accessToken}`) : null} />
                        </DialogButton>
                      ) : (
                        <span className="text-sm text-muted">{u.id === me.id ? "Your account" : "Super admin only"}</span>
                      )}
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </TableCard>
        )}
      </div>
    </>
  );
}
