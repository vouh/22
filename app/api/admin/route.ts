import { json, requireAdmin } from "@/lib/admin-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) return json({ error: "Admin access required." }, 403);
    const [admins, goals, reminders] = await Promise.all([
      admin.db.from("year22_admins").select("user_id,email,created_at").order("created_at"),
      admin.db.from("year22_admin_goals").select("id,title,details,deadline,created_at").order("deadline"),
      admin.db.from("year22_admin_reminders").select("id,title,details,recipient_email,time,timezone,days,enabled,last_sent_at").order("time"),
    ]);
    const error = admins.error || goals.error || reminders.error;
    if (error) return json({ error: error.message }, 500);
    return json({ admins: admins.data, goals: goals.data, reminders: reminders.data });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Admin setup is incomplete." }, 503); }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return json({ error: "Admin access required." }, 403);
  try {
    const body = await request.json();
    if (body.action === "invite") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email.includes("@")) return json({ error: "Enter a valid email address." }, 400);
      const { data, error } = await admin.db.auth.admin.inviteUserByEmail(email, { redirectTo: process.env.NEXT_PUBLIC_SITE_URL });
      if (error) throw error;
      const { error: insertError } = await admin.db.from("year22_admins").upsert({ user_id: data.user.id, email });
      if (insertError) throw insertError;
      return json({ ok: true });
    }
    if (body.action === "reset") {
      const email = String(body.email || "").trim().toLowerCase();
      const { data: target } = await admin.db.from("year22_admins").select("user_id").eq("email", email).maybeSingle();
      if (!target) return json({ error: "That email is not an administrator." }, 404);
      const { data, error } = await admin.db.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo: process.env.NEXT_PUBLIC_SITE_URL } });
      if (error) throw error;
      const key = process.env.RESEND_API_KEY;
      const from = process.env.RESEND_FROM_EMAIL;
      if (!key || !from) return json({ error: "Email delivery is not configured." }, 503);
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [email], subject: "Reset your 22 admin password", html: `<p>Use this secure link to reset your password:</p><p><a href="${data.properties.action_link}">Reset password</a></p>` }) });
      if (!response.ok) throw new Error("Password reset email could not be sent.");
      return json({ ok: true });
    }
    if (body.action === "goal") {
      const { error } = await admin.db.from("year22_admin_goals").insert({ title: String(body.title || "").trim(), details: String(body.details || "").trim(), deadline: body.deadline || null });
      if (error) throw error;
      return json({ ok: true });
    }
    if (body.action === "reminder") {
      const { error } = await admin.db.from("year22_admin_reminders").insert({ title: String(body.title || "").trim(), details: String(body.details || "").trim(), recipient_email: String(body.email || admin.user.email).trim().toLowerCase(), time: body.time, timezone: body.timezone || "Africa/Nairobi", days: body.days || [0,1,2,3,4,5,6], enabled: true });
      if (error) throw error;
      return json({ ok: true });
    }
    if (body.action === "remove") {
      const table = body.kind === "goal" ? "year22_admin_goals" : body.kind === "reminder" ? "year22_admin_reminders" : null;
      if (!table) return json({ error: "Unsupported item." }, 400);
      const { error } = await admin.db.from(table).delete().eq("id", body.id);
      if (error) throw error;
      return json({ ok: true });
    }
    if (body.action === "toggle") {
      const { error } = await admin.db.from("year22_admin_reminders").update({ enabled: !!body.enabled }).eq("id", body.id);
      if (error) throw error;
      return json({ ok: true });
    }
    return json({ error: "Unsupported action." }, 400);
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Request failed." }, 400); }
}

export async function DELETE(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return json({ error: "Admin access required." }, 403);
  try {
    const { user_id } = await request.json();
    if (user_id === admin.user.id) return json({ error: "You cannot remove your own admin access." }, 400);
    const { count } = await admin.db.from("year22_admins").select("user_id", { count: "exact", head: true });
    if ((count ?? 0) <= 1) return json({ error: "Keep at least one administrator." }, 400);
    const { error } = await admin.db.from("year22_admins").delete().eq("user_id", user_id);
    if (error) throw error;
    return json({ ok: true });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Request failed." }, 400); }
}
