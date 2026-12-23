import type { Metadata } from "next";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { saveSettingsAction, sendTestEmailAction } from "@/actions/admin";
import { mailConfigured } from "@/lib/email";
import { mailDescription } from "@/lib/mailer";
import { CalendarDays, Database, Mail, Plug, Send, SlidersHorizontal, Video } from "lucide-react";
import { DialogButton, ModalBody } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader, IconTile } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Field, FormGrid, Input, Textarea } from "@/components/ui/field";
import { FACULTY_RANKS } from "@/lib/constants";
import { SubmitButton } from "@/components/ui/submit-button";
import { ButtonAnchor } from "@/components/ui/button";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireUser(["super_admin"]);
  const s = Object.fromEntries((await db.select().from(settings)).map((r) => [r.key, r.value]));
  const zoom = !!(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
  return (
    <>
      <PageHeader title="Settings" description="Upload limits, the sender address, faculty ranks, approvals and what the portal is connected to." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Uploads, email and data" description="Applies to every position." icon={<SlidersHorizontal />} />
          <CardBody>
            <ActionForm action={saveSettingsAction} className="grid gap-4">
              <FormGrid>
                <Field label="Largest upload (MB)" htmlFor="max_upload_mb" hint="PDF, JPG and PNG only">
                  <Input placeholder="4" id="max_upload_mb" name="max_upload_mb" type="number" inputMode="numeric" min={1} max={4} defaultValue={s.max_upload_mb ?? "4"} />
                </Field>
                <Field label="Keep candidate data for (months)" htmlFor="retention_months" hint="DU's retention policy">
                  <Input placeholder="24" id="retention_months" name="retention_months" type="number" inputMode="numeric" min={6} max={120} defaultValue={s.retention_months ?? "24"} />
                </Field>
              </FormGrid>
              <Field label="Send emails from" htmlFor="from_address" hint="Candidates see this as the sender">
                <Input placeholder="careers@du.edu.pk" id="from_address" name="from_address" type="email" defaultValue={s.from_address ?? "careers@du.edu.pk"} />
              </Field>
              <Field label="Faculty ranks" htmlFor="faculty_ranks" hint="One rank per line. HR picks from these when creating a faculty position, or types another under Other.">
                <Textarea
                  id="faculty_ranks"
                  name="faculty_ranks"
                  rows={6}
                  placeholder={"For example:\nLecturer\nAssistant Professor"}
                  defaultValue={s.faculty_ranks ?? FACULTY_RANKS.join("\n")}
                />
              </Field>
              <Checkbox
                name="approvals_required"
                defaultChecked={s.approvals_required === "1"}
                label="Require HR and ED approvals"
                hint="Off: super admins and HR publish ads and confirm shortlists and panels themselves. On: each one waits for the Executive Director."
              />
              <div>
                <SubmitButton>Save settings</SubmitButton>
              </div>
            </ActionForm>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Integrations" description="What the portal is connected to right now." icon={<Plug />} />
          <CardBody>
            <ul className="grid gap-4 text-base">
              <li className="flex items-start gap-3">
                <IconTile tone={zoom ? "success" : "neutral"}>
                  <Video />
                </IconTile>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">Zoom</p>
                  <p className="text-sm text-muted">
                    {zoom
                      ? "Connected. Meetings are created with the waiting room on."
                      : "Not connected. Meeting links are simulated. Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET to create real meetings."}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <IconTile tone="success">
                  <CalendarDays />
                </IconTile>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">Calendar invites</p>
                  <p className="text-sm text-muted">Confirmed sessions download as calendar files that open in Google Calendar and Outlook, and update when rescheduled.</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <IconTile tone={mailConfigured() ? "success" : "neutral"}>
                  <Mail />
                </IconTile>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">Email</p>
                  <p className="break-words text-sm text-muted">{mailDescription()}</p>
                  {mailConfigured() && (
                    <DialogButton
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      label={
                        <>
                          <Send aria-hidden /> Send a test email
                        </>
                      }
                      title="Send a test email"
                      description="Sends one short email straight through the mail server."
                      icon={<Send />}
                      modalSize="sm"
                    >
                      <ActionForm action={sendTestEmailAction}>
                        <ModalBody className="grid gap-4">
                          <Field label="Send to" htmlFor="test-to" required>
                            <Input id="test-to" name="to" type="email" autoComplete="email" defaultValue={me.email} placeholder="name@example.com" required />
                          </Field>
                          <div className="flex justify-end">
                            <SubmitButton pendingText="Sending…">
                              <Send aria-hidden /> Send test email
                            </SubmitButton>
                          </div>
                        </ModalBody>
                      </ActionForm>
                    </DialogButton>
                  )}
                </div>
              </li>
              <li className="flex items-start gap-3">
                <IconTile>
                  <Database />
                </IconTile>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">Your data</p>
                  <p className="text-sm text-muted">DU owns every record and can export all of it at any time.</p>
                  <ButtonAnchor href="/api/export/all" variant="secondary" size="sm" className="mt-2">
                    Export all data to Excel
                  </ButtonAnchor>
                </div>
              </li>
            </ul>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
