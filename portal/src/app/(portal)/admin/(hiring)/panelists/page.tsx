import type { Metadata } from "next";
import Form from "next/form";
import { asc, eq, ne, and, count } from "drizzle-orm";
import { Building2, Globe, Link2, Pencil, Search, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { panelMembers, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/constants";
import { appUrl } from "@/lib/email";
import { regenerateLinkAction } from "@/actions/panels";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { IconTile } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { Stat, StatGrid } from "@/components/ui/stat";
import { TableCard, TD, TH, THead, TR } from "@/components/ui/table";
import { PanelistForm } from "@/components/panels/panelist-form";
import { CopyLink } from "@/components/panels/copy-link";

export const metadata: Metadata = { title: "Panelists" };

export default async function PanelistsPage({ searchParams }: PageProps<"/admin/panelists">) {
  await requireUser(STAFF_ROLES);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const people = await db.select().from(users).where(eq(users.role, "panel")).orderBy(asc(users.name));
  const served = new Map(
    (
      await db
        .select({ userId: panelMembers.userId, n: count() })
        .from(panelMembers)
        .where(and(ne(panelMembers.inviteStatus, "replaced"), ne(panelMembers.inviteStatus, "declined")))
        .groupBy(panelMembers.userId)
    ).map((r) => [r.userId, r.n]),
  );
  const shown = people.filter((p) => !q || `${p.name} ${p.organisation} ${p.discipline} ${p.email}`.toLowerCase().includes(q));
  const addButton = (
    <DialogButton
      label={
        <>
          <UserPlus aria-hidden /> Add panelist
        </>
      }
      title="Add a panel member"
      description="They join the directory. You pick them when you build a panel."
      icon={<UserPlus />}
      modalSize="lg"
    >
      <PanelistForm />
    </DialogButton>
  );

  return (
    <>
      <PageHeader title="Panelists" description="Internal and external panel members. Pick from this directory when you build a panel." actions={addButton} />
      <div className="grid gap-4">
        <StatGrid>
          <Stat label="In the directory" value={people.length} icon={<Users />} />
          <Stat label="Internal" value={people.filter((p) => !p.external).length} icon={<Building2 />} tone="success" />
          <Stat label="External" value={people.filter((p) => p.external).length} icon={<Globe />} tone="sand" />
          <Stat label="Serving on a panel" value={people.filter((p) => (served.get(p.id) ?? 0) > 0).length} icon={<Users />} tone="neutral" />
        </StatGrid>

        <Form action="/admin/panelists" className="grid gap-3 rounded-xl border border-line bg-white p-3 sm:grid-cols-[minmax(0,1fr)_auto]" role="search">
          <Input name="q" type="search" defaultValue={q} placeholder="Search name or discipline" aria-label="Search the directory" />
          <div className="flex max-w-full flex-wrap gap-2">
            <Button type="submit" variant="secondary">
              <Search aria-hidden /> Search
            </Button>
            {q && (
              <ButtonLink href="/admin/panelists" variant="ghost">
                Clear
              </ButtonLink>
            )}
          </div>
        </Form>

        {shown.length === 0 ? (
          <EmptyState title={people.length ? "Nobody matches that search" : "No panel members yet"} action={people.length ? undefined : addButton}>
            {people.length ? "Try a different name, organisation or discipline." : "Add the people who sit on interview panels. You can then pick them for any position."}
          </EmptyState>
        ) : (
          <TableCard title={q ? `${shown.length} matching` : "Directory"} description="Edit a person's details or copy their secure sign-in link." icon={<Users />}>
            <THead>
              <tr>
                <TH>Panelist</TH>
                <TH className="hidden md:table-cell">Contact</TH>
                <TH className="hidden lg:table-cell">Discipline</TH>
                <TH className="hidden sm:table-cell">Panels</TH>
                <TH className="text-right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <tbody>
              {shown.map((p) => {
                const n = served.get(p.id) ?? 0;
                return (
                  <TR key={p.id}>
                    <TD>
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="hidden sm:block">
                          <IconTile tone={p.external ? "sand" : "teal"}>{p.external ? <Globe /> : <Building2 />}</IconTile>
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">{p.name}</p>
                          {(p.designation || p.organisation) && <p className="text-sm text-muted">{[p.designation, p.organisation].filter(Boolean).join(", ")}</p>}
                          <p className="break-all text-sm text-muted md:hidden">{p.email}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <Badge tone={p.external ? "sand" : "teal"}>{p.external ? "External" : "Internal"}</Badge>
                            {!p.active && <Badge>Deactivated</Badge>}
                            <span className="sm:hidden">
                              <Badge>
                                {n} panel{n === 1 ? "" : "s"}
                              </Badge>
                            </span>
                          </div>
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden md:table-cell">
                      <p className="break-all">{p.email}</p>
                      {p.phone && <p className="text-sm text-muted">{p.phone}</p>}
                    </TD>
                    <TD className="hidden lg:table-cell">{p.discipline || <span className="text-muted">Not given</span>}</TD>
                    <TD className="hidden tabular-nums sm:table-cell">{n}</TD>
                    <TD>
                      <div className="flex max-w-full flex-wrap justify-end gap-2">
                        {p.accessToken && (
                          <DialogButton
                            variant="ghost"
                            size="sm"
                            label={
                              <>
                                <Link2 aria-hidden /> Link
                              </>
                            }
                            title={`Secure link for ${p.name}`}
                            description="Signs them in without a password. Send it to them privately."
                            icon={<Link2 />}
                          >
                            <ModalBody className="grid gap-4">
                              <CopyLink url={appUrl(`/x/${p.accessToken}`)} />
                              <ActionForm action={regenerateLinkAction}>
                                <input type="hidden" name="id" value={p.id} />
                                <ConfirmButton variant="secondary" size="md" question="The old link stops working." confirmText="Replace link">
                                  Replace link
                                </ConfirmButton>
                              </ActionForm>
                            </ModalBody>
                          </DialogButton>
                        )}
                        <DialogButton
                          variant="secondary"
                          size="sm"
                          label={
                            <>
                              <Pencil aria-hidden /> Edit
                            </>
                          }
                          title={`Edit ${p.name}`}
                          description="Changes apply to every panel they sit on."
                          icon={<Pencil />}
                          modalSize="lg"
                        >
                          <PanelistForm person={p} />
                        </DialogButton>
                      </div>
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
