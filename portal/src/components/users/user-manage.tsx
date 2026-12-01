import type { ReactNode } from "react";
import { KeyRound, Link2, Power, ShieldCheck } from "lucide-react";
import type { Role, users } from "@/lib/db/schema";
import { ROLE_LABELS } from "@/lib/constants";
import { updateUserAction } from "@/actions/admin";
import { ActionForm } from "@/components/ui/action-form";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ModalBody } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { IconTile } from "@/components/ui/card";
import { CopyLink } from "@/components/panels/copy-link";
import { ROLE_META } from "./roles";

type StaffRole = Exclude<Role, "candidate">;

function Block({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line">
      <div className="flex items-start gap-3 border-b border-hairline px-4 py-3">
        <IconTile tone="neutral">{icon}</IconTile>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      <div className="px-4 py-4">{children}</div>
    </section>
  );
}

/** Everything HR can do to one account, shown in the Manage popup: role, sign-in and access. */
export function UserManage({ user: u, assignable, linkUrl }: { user: typeof users.$inferSelect; assignable: StaffRole[]; linkUrl: string | null }) {
  return (
    <ModalBody className="grid gap-4">
      <Block icon={<ShieldCheck />} title="Role" hint="Changes what they can see and do from their next page load.">
        <ActionForm action={updateUserAction} className="grid gap-4">
          <input type="hidden" name="userId" value={u.id} />
          <input type="hidden" name="step" value="role" />
          <ChoiceCards
            name="role"
            legend={`Role for ${u.name}`}
            compact
            columns={assignable.length > 6 ? 4 : 3}
            defaultValue={u.role}
            options={assignable.map((r) => ({ value: r, label: ROLE_LABELS[r], icon: ROLE_META[r].icon }))}
          />
          <div>
            <SubmitButton variant="secondary" pendingText="Saving…">
              Save role
            </SubmitButton>
          </div>
        </ActionForm>
      </Block>

      {u.external ? (
        <Block icon={<Link2 />} title="Secure link" hint="Signs them in without a password. Send it to them privately.">
          <div className="grid gap-3">
            {linkUrl && <CopyLink url={linkUrl} />}
            <ActionForm action={updateUserAction}>
              <input type="hidden" name="userId" value={u.id} />
              <ConfirmButton name="step" value="link" variant="secondary" size="md" question="The old link stops working." confirmText="Replace link">
                Replace link
              </ConfirmButton>
            </ActionForm>
          </div>
        </Block>
      ) : (
        <Block icon={<KeyRound />} title="Password" hint={`Emails ${u.email} a link to choose a new password. The link lasts 24 hours.`}>
          <ActionForm action={updateUserAction}>
            <input type="hidden" name="userId" value={u.id} />
            <SubmitButton name="step" value="reset" variant="secondary" pendingText="Sending…">
              Send password reset
            </SubmitButton>
          </ActionForm>
        </Block>
      )}

      <Block
        icon={<Power />}
        title={u.active ? "Deactivate account" : "Activate account"}
        hint={u.active ? "They can no longer sign in. Their past work and the audit trail stay." : "Lets them sign in again with the same role."}
      >
        <ActionForm action={updateUserAction}>
          <input type="hidden" name="userId" value={u.id} />
          <ConfirmButton name="step" value="toggle" size="md" variant={u.active ? "danger" : "primary"} question={u.active ? `Deactivate ${u.name}?` : `Activate ${u.name}?`} confirmText={u.active ? "Deactivate" : "Activate"}>
            {u.active ? "Deactivate" : "Activate"}
          </ConfirmButton>
        </ActionForm>
      </Block>
    </ModalBody>
  );
}
