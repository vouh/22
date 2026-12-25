// Applies prisma/migrations/20261225120000_accounts using Prisma's own database
// connection. All or nothing, and safe to run again. Run: npm run db:accounts
import { readFileSync } from "node:fs";
import pg from "pg";
import "../prisma.config.ts"; // loads the connection settings

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const sql = readFileSync(new URL("../prisma/migrations/20261225120000_accounts/migration.sql", import.meta.url), "utf8");
const db = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });

try {
  await db.connect();
  await db.query("begin");
  await db.query(sql);
  const { rows } = await db.query("select email from auth.users where raw_app_meta_data ->> 'role' = 'owner'");
  if (rows.length !== 1) throw new Error(`Expected one owner, found ${rows.length}. Nothing was changed.`);
  await db.query("commit");
  console.log(`Done. The owner is ${rows[0].email}. Sign out and in again to see Settings > People.`);
} catch (err) {
  await db.query("rollback").catch(() => {});
  console.error("Migration failed, nothing was changed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
