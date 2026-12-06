import { runDueReminders } from "@/lib/reminders";
import { runPanelReminders } from "@/lib/panels";

/**
 * F10 and E4: sends due session reminders and panel nudges (availability poll, meeting time). Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`;
 * other schedulers can send the secret in the x-cron-secret header instead.
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? request.headers.get("x-cron-secret");
  if (secret && given !== secret) return Response.json({ error: "Not allowed" }, { status: 401 });
  const sent = (await runDueReminders()) + (await runPanelReminders());
  return Response.json({ sent, at: new Date().toISOString() });
}

export const GET = handle;
export const POST = handle;
