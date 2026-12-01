import { requireUser } from "@/lib/auth";
import { sectionTabs } from "@/components/layout/nav-items";
import { SectionTabs } from "@/components/layout/section-tabs";

/** Administration: Users and roles, Import, Audit log and Settings as tabs, filtered by role. */
export default async function SystemLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser(["super_admin", "hr", "ed"]);
  return (
    <>
      <SectionTabs tabs={sectionTabs(user.role, "system")} />
      {children}
    </>
  );
}
