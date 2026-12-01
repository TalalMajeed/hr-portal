import { redirect } from "next/navigation";

/** New positions are created in a popup on the positions list; this keeps old links working. */
export default function NewPositionPage() {
  redirect("/admin/positions?new=1");
}
