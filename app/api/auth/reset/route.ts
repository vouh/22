import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, findByEmail, isSuspended } from "@/lib/accounts-server";
import { codeEmail } from "@/lib/email-templates";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { sendEmail } from "@/lib/resend";
import { emailOnlySchema } from "@/lib/schemas";

const COOLDOWN_MS = 25_000; // just under the 30s the "Send a new code" button waits

// Password reset: has Supabase generate a recovery code and sends it through Resend.
// The browser finishes with verifyOtp({ type: "recovery" }) and updateUser({ password }).
// Says so when no account uses that email; limited per connection so lists of addresses can't be tested.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const parsed = parseBody(emailOnlySchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { email } = parsed.data;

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
    return Response.json({ code: "code_send_failed" }, { status: 500 });
  }
}
