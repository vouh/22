// Applies one folder from prisma/migrations using Prisma's own database connection.
// All or nothing, and these migrations are safe to run again.
// Run: npm run db:accounts, or npm run db:access
import { readFileSync } from "node:fs";
import pg from "pg";
import "../prisma.config.ts"; // loads the connection settings

const name = process.argv[2] ?? "";
if (!/^\d{14}_[a-z_]+$/.test(name)) throw new Error("Usage: node scripts/migrate.mts <migration folder>");
const sql = readFileSync(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), "utf8");
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL is not set");
const db = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });

try {
  await db.connect();
  await db.query("begin");
  await db.query(sql);
  const { rows } = await db.query("select email from auth.users where raw_app_meta_data ->> 'role' = 'owner'");
  if (rows.length !== 1) throw new Error(`Expected one owner, found ${rows.length}.`);
  await db.query("commit");
  console.log(`Done: ${name}. The owner is ${rows[0].email}.`);
  if (name.endsWith("_number_codes")) {
    const own = await db.query("select a.code from public.year22_access a join auth.users u on u.id = a.user_id where u.raw_app_meta_data ->> 'role' = 'owner'");
    console.log(`The owner's access code is ${own.rows[0]?.code}.`);
  }
} catch (err) {
  await db.query("rollback").catch(() => {});
  console.error("Migration failed, nothing was changed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
