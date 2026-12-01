import { requireUser } from "@/lib/auth";
import { visiblePositionIds } from "@/lib/access";
import { pendingApprovals } from "@/lib/approvals";
import { STAFF_ROLES } from "@/lib/constants";
import { sectionTabs } from "@/components/layout/nav-items";
import { SectionTabs } from "@/components/layout/section-tabs";

/** Hiring: Positions, Approvals, Schedule and Panelists as tabs. Approvals shows how many wait for this user. */
export default async function HiringLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser(STAFF_ROLES);
  const visible = await visiblePositionIds(user);
  const mineRoles = (w: "HR" | "ED") => (w === "ED" ? ["ed", "super_admin"] : ["hr", "super_admin"]).includes(user.role);
  const waiting = (await pendingApprovals()).filter((i) => (!visible || visible.includes(i.positionId)) && mineRoles(i.waitingOn)).length;
  return (
    <>
      <SectionTabs tabs={sectionTabs(user.role, "hiring")} counts={waiting ? { "/admin/approvals": waiting } : {}} />
      {children}
    </>
  );
}
