import { createClient } from "@supabase/supabase-js";
import { isSuspended } from "@/lib/accounts-server";
import { codeEmail } from "@/lib/email-templates";
import { env, sendEmail } from "@/lib/resend";

const COOLDOWN_MS = 25_000; // just under the 30s the "Send a new code" button waits

// Password reset: has Supabase generate a recovery code and sends it through Resend.
// The browser finishes with verifyOtp({ type: "recovery" }) and updateUser({ password }).
// The answer is the same whether or not the account exists.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ code: "validation_failed" }, { status: 400 });

  try {
    const admin = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (listError) throw listError;
    const user = list.users.find((u) => u.email?.toLowerCase() === email);
    const recent = !!user?.recovery_sent_at && Date.now() - Date.parse(user.recovery_sent_at) < COOLDOWN_MS;
    if (user && !isSuspended(user) && !recent) {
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
