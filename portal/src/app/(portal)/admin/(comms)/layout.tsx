import { requireUser } from "@/lib/auth";
import { sectionTabs } from "@/components/layout/nav-items";
import { SectionTabs } from "@/components/layout/section-tabs";

/** Communication: Emails and Templates as tabs. */
export default async function CommsLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser(["super_admin", "hr"]);
  return (
    <>
      <SectionTabs tabs={sectionTabs(user.role, "comms")} />
      {children}
    </>
  );
}
