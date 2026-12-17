import { adminDb, json } from "@/lib/admin-server";

export const runtime = "nodejs";

const dayIndex: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Unauthorized" }, 401);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) return json({ error: "Email delivery is not configured." }, 503);
  try {
    const db = adminDb();
    const { data: rows, error } = await db.from("year22_admin_reminders").select("*").eq("enabled", true);
    if (error) throw error;
    const now = new Date();
    const due = (rows || []).filter((r) => {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: r.timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
      const part = (type: string) => parts.find((p) => p.type === type)?.value || "";
      const hm = `${part("hour")}:${part("minute")}`;
      const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: r.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
      return r.days.includes(dayIndex[part("weekday")]) && hm === String(r.time).slice(0, 5) && (!r.last_sent_at || new Intl.DateTimeFormat("en-CA", { timeZone: r.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(r.last_sent_at)) !== stamp);
    });
    let sent = 0;
    for (const item of due) {
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [item.recipient_email], subject: `22 reminder: ${item.title}`, text: `${item.title}${item.details ? `\n\n${item.details}` : ""}` }) });
      if (!response.ok) continue;
      const { error: updateError } = await db.from("year22_admin_reminders").update({ last_sent_at: now.toISOString() }).eq("id", item.id);
      if (!updateError) sent++;
    }
    return json({ sent, due: due.length });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Reminder job failed." }, 500); }
}
