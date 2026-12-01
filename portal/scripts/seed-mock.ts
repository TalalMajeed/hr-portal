/**
 * Mock data for local development: people in every role (the accounts in CLAUDE.md,
 * password DevPass-2026), six positions at different stages, applications, reviews,
 * panels, interviews, evaluations and a decided Selection Board.
 *
 * Run through `npm run db:reset:dev`, which wipes and migrates the local database first.
 * Refuses anything but a local database.
 */
import { count } from "drizzle-orm";
import { assertLocal, db, pool, schema } from "./mock/db";
import { seedBase } from "./mock/base";
import { seedProcess } from "./mock/process";
import { seedBoard } from "./mock/board";

async function main() {
  assertLocal();
  const existing = (await db.select({ n: count() }).from(schema.positions))[0].n;
  if (existing > 0) throw new Error("The database already has positions. Run `npm run db:reset:dev` to start from a clean database.");
  const ctx = await seedBase();
  await seedProcess(ctx);
  await seedBoard(ctx);
  await pool.end();
  console.log("Mock data loaded. Every account's password is DevPass-2026 (see CLAUDE.md).");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
