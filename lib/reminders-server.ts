// Server-only: finds habits and reminders that are due in each user's timezone
// and emails them through Resend. Called by the cron route every few minutes.
import { createClient } from "@supabase/supabase-js";
import { dow, normalize, scheduled } from "./model";
import { remindersEmail } from "./email-templates";
import { env, sendEmail as send } from "./resend";
import type { State } from "./types";

const FALLBACK_TZ = "Africa/Nairobi";
/** A cron run that arrives late still sends anything due within this many minutes. */
const WINDOW_MIN = 45;

type Due = { key: string; title: string; time: string };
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

const toMinutes = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + (m || 0); };

export function dueItems(S: State, now: Date) {
  const { day, minutes } = localClock(S.profile.timezone || FALLBACK_TZ, now);
  const isDue = (time: string) => { const t = toMinutes(time); return t <= minutes && minutes - t <= WINDOW_MIN; };
  const items: Due[] = [];
  for (const h of S.habits) {
    if (h.remind && h.time && scheduled(h, day) && !h.log[day] && isDue(h.time)) items.push({ key: `h:${h.id}`, title: h.title, time: h.time });
  }
  for (const r of S.reminders) {
    if (!r.enabled || !r.time || !isDue(r.time)) continue;
    if (r.date ? r.date === day : r.days.includes(dow(day))) items.push({ key: `r:${r.id}`, title: r.title, time: r.time });
  }
  return { day, items };
}

const sendEmail = (to: string[], items: Due[]) => send({ to, ...remindersEmail(items) });

export async function sendDueReminders(now = new Date()) {
  const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from("year22").select("user_id,email,state").range(0, 999);
  if (error) throw error;

  let sent = 0;
  const failures: string[] = [];
  for (const row of (data ?? []) as Row[]) {
    const S = normalize(row.state ?? {});
    const to = S.notifyEmails;
    if (!to.length) continue;
    const { day, items } = dueItems(S, now);
    if (!items.length) continue;

    // Claim each item first; only rows actually inserted are ours to send.
    const { data: claimed, error: claimError } = await db
      .from("year22_reminder_sends")
      .upsert(items.map((i) => ({ user_id: row.user_id, item_key: i.key, day })), { onConflict: "user_id,item_key,day", ignoreDuplicates: true })
      .select("item_key");
    if (claimError) { failures.push(`${row.user_id}: ${claimError.message}`); continue; }
    const keys = new Set((claimed ?? []).map((c: { item_key: string }) => c.item_key));
    const fresh = items.filter((i) => keys.has(i.key));
    if (!fresh.length) continue;

    try {
      await sendEmail(to, fresh);
      sent += fresh.length;
    } catch (err) {
      failures.push(`${row.user_id}: ${err instanceof Error ? err.message : String(err)}`);
      // Release the claims so the next run retries.
      await db.from("year22_reminder_sends").delete().eq("user_id", row.user_id).eq("day", day).in("item_key", [...keys]);
    }
  }
  return { sent, failures };
}
