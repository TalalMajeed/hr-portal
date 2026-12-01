/**
 * Wipes the local development database (every table and the migration history) so
 * `npm run db:reset:dev` can rebuild it from the migrations. Local databases only.
 */
import { assertLocal, pool } from "./mock/db";

async function main() {
  assertLocal();
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;");
  await pool.end();
  console.log("Local database wiped.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
