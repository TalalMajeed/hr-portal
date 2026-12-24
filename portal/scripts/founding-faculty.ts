/**
 * The six founding faculty ads, word for word from DU's advertisement document.
 *
 *   npm run ads:founding                 creates any that are missing, as drafts
 *   npm run ads:founding -- --publish    creates and publishes them
 *
 * A post with the same title keeps its code and gets the new text, questions and rolling
 * closing date, unless someone has already applied to it: then it is left alone.
 * A withdrawn post stays withdrawn: that ad gets a new post with its own code.
 * Safe to run again. Works on any database, so check DATABASE_URL first.
 */
import { and, eq, ne, sql } from "drizzle-orm";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../src/lib/db/schema";
import { ROLLING_CLOSING } from "../src/lib/closing";
import { FOUNDING_ADS } from "./founding-faculty-ads";

const { adverts, advertRuns, applications, auditLog, positionDocs, positionEvents, positions } = schema;

async function main() {
  const publish = process.argv.includes("--publish");
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL.");
  console.log(`Database: ${new URL(url).hostname}. Mode: ${publish ? "publish" : "drafts"}.`);
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle(pool, { schema });

  await db.transaction(async (tx) => {
    for (const ad of FOUNDING_ADS) {
      const now = new Date().toISOString();
      const content = { body: ad.body, questions: ad.questions, closingAt: ROLLING_CLOSING, updatedAt: now };
      const live = { status: "published" as const, publishedAt: now };
      let p = (await tx.select().from(positions).where(and(eq(positions.title, ad.title), ne(positions.status, "withdrawn"))))[0];
      const old = p && (await tx.select().from(adverts).where(eq(adverts.positionId, p.id)))[0];
      if (p) {
        const sent = await tx.select({ id: applications.id }).from(applications).where(and(eq(applications.positionId, p.id), ne(applications.status, "draft")));
        if (sent.length) {
          console.log(`${p.code} ${p.title}: left alone, ${sent.length} already applied.`);
          continue;
        }
      } else {
        const year = new Date().getFullYear();
        const last = (await tx.select({ n: sql<number>`coalesce(max(substring(${positions.code} from 9)::int), 0)` }).from(positions).where(sql`${positions.code} ~ ${`^DU-${year}-[0-9]+$`}`))[0].n;
        p = (
          await tx
            .insert(positions)
            .values({ code: `DU-${year}-${String(last + 1).padStart(3, "0")}`, title: ad.title, type: "faculty", category: "Faculty", department: ad.area, rank: "Founding Faculty", approvalStatus: "approved", stage: 2 })
            .returning()
        )[0];
        const docs = {
          jd: { summary: "", duties: [], requiredQualifications: [], preferredQualifications: [], experience: "", skills: [], requiredDocuments: ["cv"] },
          criteria: { items: [] },
          rubric: { shortlisting: [], interview: [], talk: [], second_round: [] },
        };
        for (const [kind, value] of Object.entries(docs)) await tx.insert(positionDocs).values({ positionId: p.id, kind: kind as "jd", version: 1, content: value, note: "Blank" });
      }
      const goLive = publish && old?.status !== "published";
      if (old) await tx.update(adverts).set({ ...content, ...(goLive ? live : {}) }).where(eq(adverts.id, old.id));
      else await tx.insert(adverts).values({ positionId: p.id, ...content, ...(goLive ? live : {}) });
      if (goLive) {
        await tx.insert(advertRuns).values({ positionId: p.id, channel: "DU careers page", runDate: now.slice(0, 10) });
        if (p.stage < 3) {
          await tx.update(positions).set({ stage: 3, updatedAt: now }).where(eq(positions.id, p.id));
          await tx.insert(positionEvents).values({ positionId: p.id, type: "stage_changed", fromStage: p.stage, toStage: 3, reason: "Ad published" });
        }
      }
      await tx.insert(auditLog).values({ action: old ? "advert_saved" : "advert_generated", entity: "position", entityId: p.id, detail: "Founding faculty ads script" });
      console.log(`${p.code} ${p.title}: ${old ? "updated" : "created"}, ${goLive ? "published" : (old?.status ?? "draft")}.`);
    }
  });
  await pool.end();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
