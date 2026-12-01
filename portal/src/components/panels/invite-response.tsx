import { respondInviteAction } from "@/actions/panels";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input } from "@/components/ui/field";

/** E4: accept in one click, or decline with a reason. */
export function InviteResponse({ panelId }: { panelId: number }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <ActionForm action={respondInviteAction}>
        <input type="hidden" name="panelId" value={panelId} />
        <input type="hidden" name="response" value="accept" />
        <SubmitButton size="sm" pendingText="Accepting…">
          Accept invitation
        </SubmitButton>
      </ActionForm>
      <details className="w-full sm:w-auto">
        <summary className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-sm font-medium text-ink hover:bg-off">Decline</summary>
        <ActionForm action={respondInviteAction} className="mt-2 grid gap-2 sm:w-80">
          <input type="hidden" name="panelId" value={panelId} />
          <input type="hidden" name="response" value="decline" />
          <Field label="Reason" htmlFor={`dec-${panelId}`}>
            <Input placeholder="For example: travelling that week" id={`dec-${panelId}`} name="reason" required />
          </Field>
          <div>
            <SubmitButton size="sm" variant="danger" pendingText="Sending…">
              Decline invitation
            </SubmitButton>
          </div>
        </ActionForm>
      </details>
    </div>
  );
}
