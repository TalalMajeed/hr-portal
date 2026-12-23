import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";

/**
 * Whether positions, ads, shortlists and panels wait for HR and the ED (A2, B2, D7).
 * Off unless the super admin turns it on in Settings: DU is short of staff, so by default
 * whoever does the step completes it.
 */
export async function approvalsRequired() {
  const row = (await db.select().from(settings).where(eq(settings.key, "approvals_required")))[0];
  return row?.value === "1";
}
