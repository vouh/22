// Server-only: finds schedule alerts that are due in each user's timezone
// and sends them by email and to people's devices. Called by the cron route every few minutes.
import { createClient } from "@supabase/supabase-js";
import { isSuspended, isTrusted } from "./accounts-server";
import { alertLabel, dueAlerts, normalize, type Alert } from "./model";
import { settle } from "./pause";
import { sendPush, type Device } from "./push-server";
import { remindersEmail } from "./email-templates";
import { env, sendEmail as send } from "./resend";
import type { State } from "./types";

const FALLBACK_TZ = "Africa/Nairobi";
type Row = { user_id: string; email: string | null; state: Partial<State> };

export function localClock(tz: string, now: Date) {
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
  // Without the device list, emails still go out.
  const { data: known, error: deviceError } = await db.from("year22_push").select("endpoint,user_id,p256dh,auth").range(0, 4999);
  if (deviceError) failures.push(`devices: ${deviceError.message}`);
  const devicesOf = Map.groupBy((known ?? []) as Device[], (d) => d.user_id);

  /** Claims each alert before sending, so it goes out once. If sending fails, the claim is released and the next run retries. */
  const once = async (userId: string, items: Alert[], prefix: string, deliver: (fresh: Alert[]) => Promise<void>) => {
    const { data: claimed, error: claimError } = await db
      .from("year22_reminder_sends")
      .upsert(items.map((i) => ({ user_id: userId, item_key: prefix + i.key, day: i.day })), { onConflict: "user_id,item_key,day", ignoreDuplicates: true })
      .select("item_key,day");
    if (claimError) { failures.push(`${userId}: ${claimError.message}`); return; }
    const ours = new Set((claimed ?? []).map((c: { item_key: string; day: string }) => `${c.day} ${c.item_key}`));
    const fresh = items.filter((i) => ours.has(`${i.day} ${prefix}${i.key}`));
    if (!fresh.length) return;
    try {
      await deliver(fresh);
      sent += fresh.length;
    } catch (err) {
      failures.push(`${userId}: ${err instanceof Error ? err.message : String(err)}`);
      for (const i of fresh) await db.from("year22_reminder_sends").delete().eq("user_id", userId).eq("day", i.day).eq("item_key", prefix + i.key);
    }
  };

  for (const row of (data ?? []) as Row[]) {
    const S = normalize(row.state ?? {});
    let to = S.notifyEmails;
    const devices = devicesOf.get(row.user_id) ?? [];
    if (!to.length && !devices.length) continue;
    const { day, minutes } = localClock(S.profile.timezone || FALLBACK_TZ, now);
    const items = dueAlerts(settle(S, day), day, minutes);
    if (!items.length) continue;
    const { data: owner } = await db.auth.admin.getUserById(row.user_id);
    if (!owner.user || isSuspended(owner.user)) continue; // suspended accounts get nothing
    const own = owner.user.email_confirmed_at ? owner.user.email?.toLowerCase() : undefined;
    if (!isTrusted(owner.user)) to = to.filter((em) => em === own); // public accounts can't email strangers

    // Email and devices are claimed apart, so trouble with one never repeats or blocks the other.
    if (to.length) await once(row.user_id, items, "", (fresh) => sendEmail(to, fresh));
    // One at a time, so a retry never repeats an alert that already arrived.
    if (devices.length) for (const item of items) await once(row.user_id, [item], "push:", async ([{ key, before, slot }]) => {
      const { reached, errors } = await sendPush(db, devices, {
        title: `${alertLabel(before)}: ${slot.title}`, body: (slot.note || `Scheduled for ${slot.time}`).slice(0, 300), tag: key,
        ...(slot.habit ? { habit: slot.habit.id } : { view: "reminders" }),
      });
      if (!reached && errors.length) throw new Error(errors[0]);
      failures.push(...errors.map((e) => `${row.user_id}: ${e}`));
    });
  }
  return { sent, failures };
}
