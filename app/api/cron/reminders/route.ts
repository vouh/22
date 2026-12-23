import { timingSafeEqual } from "node:crypto";
import { sendDueReminders } from "@/lib/reminders-server";

// Called every 5 minutes by Supabase pg_cron (see supabase/schema.sql) with
// "Authorization: Bearer <CRON_SECRET>".
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const result = await sendDueReminders();
    if (result.failures.length) console.error("[22] reminder failures", result.failures);
    return Response.json(result);
  } catch (err) {
    console.error("[22] reminder run failed", err);
    return Response.json({ error: err instanceof Error ? err.message : "Reminder run failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
