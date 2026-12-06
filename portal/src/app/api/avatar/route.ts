import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { profilePhotoId } from "@/lib/candidate";
import { readUpload } from "@/lib/uploads";

/**
 * The signed-in candidate's passport photograph, used as their profile picture. Read on every
 * page, so it isn't written to the audit log like other file views; `?v=` changes with each new
 * photo, which lets the browser keep it.
 */
export async function GET() {
  const user = await getUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const id = await profilePhotoId(user.id);
  if (!id) return new Response("No photograph yet.", { status: 404 });
  const doc = (await db.select({ mime: documents.mime }).from(documents).where(eq(documents.id, id)))[0];
  const body = await readUpload(id);
  if (!doc || !body) return new Response("No photograph yet.", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": doc.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
