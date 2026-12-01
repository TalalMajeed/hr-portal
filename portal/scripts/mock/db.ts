import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../../src/lib/db/schema";

/** The mock seed opens its own connection: src/lib/db is server-only. Local databases only. */
const url = process.env.DATABASE_URL ?? "";
export const pool = new Pool({ connectionString: url, max: 4 });
export const db = drizzle(pool, { schema });
export { schema };

export const DAY = 86_400_000;
export const now = Date.now();
export const daysAgo = (n: number, hour = 10) => {
  const d = new Date(now - n * DAY);
  d.setUTCHours(hour - 5, 0, 0, 0); // hour in PKT
  return d.toISOString();
};
export const daysAhead = (n: number, hour = 10) => daysAgo(-n, hour);

/** Refuses anything but a local database, so mock data can never reach Neon or production. */
export function assertLocal() {
  if (!url) throw new Error("Set DATABASE_URL (the npm scripts read .env.local).");
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || process.env.VERCEL_ENV || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to touch ${host}. Development data only goes into a local database.`);
  }
}
