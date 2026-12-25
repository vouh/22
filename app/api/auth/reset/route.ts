import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, findByEmail, isSuspended } from "@/lib/accounts-server";
import { codeEmail } from "@/lib/email-templates";
import { sendEmail } from "@/lib/resend";

const COOLDOWN_MS = 25_000; // just under the 30s the "Send a new code" button waits

// Password reset: has Supabase generate a recovery code and sends it through Resend.
// The browser finishes with verifyOtp({ type: "recovery" }) and updateUser({ password }).
// Says so when no account uses that email; limited per connection so lists of addresses can't be tested.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ code: "validation_failed" }, { status: 400 });

  try {
    const admin = adminClient();
    const { data: allowed, error: limitError } = await admin.rpc("year22_allow", { p_key: limitKey("reset-ip", ipOf(request)) });
    if (limitError) throw limitError;
    if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    const user = await findByEmail(admin, email);
    if (!user) return Response.json({ code: "no_account" }, { status: 404 });
    if (isSuspended(user)) return Response.json({ code: "user_banned" }, { status: 403 });
    const recent = !!user.recovery_sent_at && Date.now() - Date.parse(user.recovery_sent_at) < COOLDOWN_MS;
    if (!recent) {
      const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
      if (error) throw error;
      await sendEmail({ to: [email], ...codeEmail(data.properties.email_otp, "reset") });
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[22] reset code failed", err);
    const detail = process.env.NODE_ENV === "production" ? undefined : err instanceof Error ? err.message : String(err);
    return Response.json({ code: "code_send_failed", detail }, { status: 500 });
  }
}
