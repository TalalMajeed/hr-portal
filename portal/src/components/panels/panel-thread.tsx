import { asc, eq } from "drizzle-orm";
import { MessagesSquare, Send } from "lucide-react";
import { db } from "@/lib/db";
import { panelMembers, panelMessages, users } from "@/lib/db/schema";
import { formatDateTime, initials } from "@/lib/format";
import { postPanelMessageAction } from "@/actions/panels";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Textarea } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/layout/avatar";
import { cn } from "@/components/ui/cn";

/**
 * E: the panel's message thread, shared by HR and the members. Each message is also emailed to
 * everyone else on the panel with a link back here, so replies stay in one place.
 */
export async function PanelThread({ panelId, viewerId, anchor, canPost = true }: { panelId: number; viewerId: number; anchor: string; canPost?: boolean }) {
  const rows = await db
    .select({ msg: panelMessages, name: users.name, role: users.role })
    .from(panelMessages)
    .innerJoin(users, eq(users.id, panelMessages.userId))
    .where(eq(panelMessages.panelId, panelId))
    .orderBy(asc(panelMessages.createdAt), asc(panelMessages.id));
  const chairs = new Set(
    (await db.select({ userId: panelMembers.userId, isChair: panelMembers.isChair }).from(panelMembers).where(eq(panelMembers.panelId, panelId)))
      .filter((m) => m.isChair)
      .map((m) => m.userId),
  );

  return (
    <Card>
      <span id={anchor} className="block scroll-mt-20" />
      <CardHeader
        icon={<MessagesSquare />}
        title="Messages"
        description="One thread for HR and the panel. Each message is emailed to everyone else on the panel too."
      />
      <CardBody className="grid gap-4">
        {rows.length === 0 ? (
          <p className="text-base text-muted">No messages yet. Use this to agree times, share notes before the meeting or ask HR a question.</p>
        ) : (
          <ol className="grid gap-3">
            {rows.map(({ msg, name, role }) => {
              const mine = msg.userId === viewerId;
              return (
                <li key={msg.id} className="flex gap-3">
                  <Avatar initials={initials(name)} />
                  <div className={cn("min-w-0 flex-1 rounded-lg border px-3 py-2", mine ? "border-teal/30 bg-tint/60" : "border-line bg-off")}>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
                      <span className="font-semibold text-ink">{mine ? "You" : name}</span>
                      {role === "panel" ? chairs.has(msg.userId) && <Badge tone="teal">Chair</Badge> : <Badge tone="neutral">HR</Badge>}
                      <span className="text-sm text-muted">{formatDateTime(msg.createdAt)} PKT</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line break-words text-base text-ink">{msg.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {canPost && (
          <ActionForm action={postPanelMessageAction} className="grid gap-3" resetOnSuccess>
            <input type="hidden" name="panelId" value={panelId} />
            <Field label="New message" htmlFor={`${anchor}-body`}>
              <Textarea
                id={`${anchor}-body`}
                name="body"
                rows={3}
                maxLength={4000}
                required
                placeholder="For example: Could we start 15 minutes earlier on Tuesday?"
              />
            </Field>
            <div>
              <SubmitButton size="sm" pendingText="Sending…">
                <Send aria-hidden /> Send message
              </SubmitButton>
            </div>
          </ActionForm>
        )}
      </CardBody>
    </Card>
  );
}
