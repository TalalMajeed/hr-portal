import { History } from "lucide-react";
import type { DocKind, positionDocs } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/format";
import { restoreVersionAction } from "@/actions/positions";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { DocPreview, DOC_LABELS } from "./doc-preview";

/** A8: every saved version of one part of the position file, in a popup. Restoring makes a new version, so nothing is lost. */
export function VersionHistory({
  positionId,
  kinds,
  history,
  names,
}: {
  positionId: number;
  kinds: DocKind[];
  history: (typeof positionDocs.$inferSelect)[];
  names: Map<number, string>;
}) {
  const list = history.filter((h) => kinds.includes(h.kind));
  if (!list.length) return null;
  return (
    <DialogButton
      variant="ghost"
      size="sm"
      label={
        <>
          <History aria-hidden /> History ({list.length})
        </>
      }
      title="Version history"
      description="Open a version to read it. Restoring it saves it as the newest version and keeps the history."
      icon={<History />}
      modalSize="lg"
    >
      <ModalBody>
        <ul className="grid gap-2">
          {list.map((h, i) => (
            <li key={h.id} className="rounded-xl border border-line">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                  <span className="text-base font-semibold text-ink">
                    {DOC_LABELS[h.kind]} v{h.version}
                  </span>
                  {i === list.findIndex((x) => x.kind === h.kind) && <Badge tone="teal">Current</Badge>}
                  <span className="text-sm text-muted">
                    {formatDateTime(h.createdAt)}
                    {h.createdBy ? ` · ${names.get(h.createdBy) ?? "Unknown"}` : ""}
                  </span>
                  {h.note && <span className="w-full text-sm text-ink">{h.note}</span>}
                </summary>
                <div className="border-t border-hairline bg-off/50 px-4 py-4">
                  <DocPreview kind={h.kind} content={h.content} />
                  <ActionForm action={restoreVersionAction} className="mt-4">
                    <input type="hidden" name="id" value={positionId} />
                    <input type="hidden" name="docId" value={h.id} />
                    <SubmitButton variant="secondary" size="sm" pendingText="Restoring…">
                      Restore this version
                    </SubmitButton>
                  </ActionForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </ModalBody>
    </DialogButton>
  );
}
