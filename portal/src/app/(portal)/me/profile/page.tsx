import type { Metadata } from "next";
import { FileText, UserRound, UsersRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { currentCv, getProfile } from "@/lib/candidate";
import { detailsOf } from "@/lib/candidate-details";
import { TIMEZONES } from "@/lib/constants";
import { maxUploadBytes } from "@/lib/uploads";
import { savePersonalAction, saveReferencesAction, uploadProfileFileAction } from "@/actions/candidate";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PersonalForm } from "@/components/candidate/personal-form";
import { FileSlot } from "@/components/candidate/file-slot";
import { ReferenceEditor } from "@/components/candidate/profile-sections";

export const metadata: Metadata = { title: "My profile" };

/** Optional: the application form asks for the same things and saves them here. */
export default async function ProfilePage() {
  const user = await requireUser(["candidate"]);
  const p = await getProfile(user.id);
  return (
    <>
      <PageHeader title="My profile" description="Saved from your applications and filled in for you next time. Everything saves as you type." />
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader icon={<UserRound />} title="Personal information" />
          <CardBody>
            <PersonalForm action={savePersonalAction} timezones={TIMEZONES} values={{ ...detailsOf(p), name: user.name, email: user.email, phone: user.phone, timezone: p.timezone }} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader icon={<FileText />} title="CV" />
          <CardBody>
            <FileSlot upload={uploadProfileFileAction} kind="cv" title="Detailed CV" formats="PDF, JPG or PNG" current={await currentCv(user.id)} limitMb={(await maxUploadBytes()) / 1024 / 1024} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader icon={<UsersRound />} title="References" />
          <CardBody>
            <ReferenceEditor rows={p.references} action={saveReferencesAction} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
