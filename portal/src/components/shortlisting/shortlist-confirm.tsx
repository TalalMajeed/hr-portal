import { Mail } from "lucide-react";
import { shortlistApprovalAction } from "@/actions/shortlisting";
import { ActionForm } from "@/components/ui/action-form";
import { HeaderText } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";

/** With approvals off: one button that emails everyone on the shortlist who hasn't been told yet. */
export function ShortlistConfirm({ positionId, toTell }: { positionId: number; toTell: number }) {
  if (!toTell) return null;
  const people = `${toTell} shortlisted candidate${toTell === 1 ? "" : "s"}`;
  return (
    <ActionForm action={shortlistApprovalAction} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-5 py-4">
      <input type="hidden" name="positionId" value={positionId} />
      <HeaderText icon={<Mail />} title={`${people} not told yet`} description="Nobody is emailed until you press the button." />
      <SubmitButton name="intent" value="approve" pendingText="Sending…">
        Email {people}
      </SubmitButton>
    </ActionForm>
  );
}
