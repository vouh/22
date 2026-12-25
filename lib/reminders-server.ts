// Server-only: finds schedule alerts that are due in each user's timezone
// and emails them through Resend. Called by the cron route every few minutes.
import { createClient } from "@supabase/supabase-js";
import { isSuspended, isTrusted } from "./accounts-server";
import { dueAlerts, normalize, type Alert } from "./model";
import { remindersEmail } from "./email-templates";
import { env, sendEmail as send } from "./resend";
import type { State } from "./types";

const FALLBACK_TZ = "Africa/Nairobi";
type Row = { user_id: string; email: string | null; state: Partial<State> };

function localClock(tz: string, now: Date) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  } catch {
    return localClock(FALLBACK_TZ, now);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, minutes: +get("hour") * 60 + +get("minute") };
}

const sendEmail = (to: string[], alerts: Alert[]) =>
  send({ to, ...remindersEmail(alerts.map(({ before, slot }) => ({ before, time: slot.time, title: slot.title, note: slot.note, color: slot.color }))) });

export async function sendDueReminders(now = new Date()) {
  const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from("year22").select("user_id,email,state").range(0, 999);
  if (error) throw error;

  let sent = 0;
  const failures: string[] = [];
  for (const row of (data ?? []) as Row[]) {
    const S = normalize(row.state ?? {});
    let to = S.notifyEmails;
    if (!to.length) continue;
    const { day, minutes } = localClock(S.profile.timezone || FALLBACK_TZ, now);
    const items = dueAlerts(S, day, minutes);
    if (!items.length) continue;
    const { data: owner } = await db.auth.admin.getUserById(row.user_id);
    if (!owner.user || isSuspended(owner.user)) continue; // suspended accounts get no emails
    const own = owner.user.email_confirmed_at ? owner.user.email?.toLowerCase() : undefined;
    if (!isTrusted(owner.user)) to = to.filter((em) => em === own); // public accounts can't email strangers
    if (!to.length) continue;

    // Claim each item first; only rows actually inserted are ours to send.
    const { data: claimed, error: claimError } = await db
      .from("year22_reminder_sends")
      .upsert(items.map((i) => ({ user_id: row.user_id, item_key: i.key, day: i.day })), { onConflict: "user_id,item_key,day", ignoreDuplicates: true })
      .select("item_key,day");
    if (claimError) { failures.push(`${row.user_id}: ${claimError.message}`); continue; }
    const ours = new Set((claimed ?? []).map((c: { item_key: string; day: string }) => `${c.day} ${c.item_key}`));
    const fresh = items.filter((i) => ours.has(`${i.day} ${i.key}`));
    if (!fresh.length) continue;

    try {
      await sendEmail(to, fresh);
      sent += fresh.length;
    } catch (err) {
      failures.push(`${row.user_id}: ${err instanceof Error ? err.message : String(err)}`);
      // Release the claims so the next run retries.
      for (const i of fresh) await db.from("year22_reminder_sends").delete().eq("user_id", row.user_id).eq("day", i.day).eq("item_key", i.key);
    }
  }
  return { sent, failures };
}
