import { createClient } from "@supabase/supabase-js";
import { ipOf, limitKey, openAccess } from "@/lib/access-server";
import { adminClient } from "@/lib/accounts-server";
import { codeEmail } from "@/lib/email-templates";
import { env, sendEmail } from "@/lib/resend";

// Sign-in step 2: finds the account by access code, or by email on a first visit, checks the password, has Supabase generate a one-time code
// without emailing it, and sends that code through Resend instead.
// The browser then finishes with supabase.auth.verifyOtp({ type: "email" }).
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { access?: unknown; email?: unknown; password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) return Response.json({ code: "invalid_credentials" }, { status: 400 });

  try {
    const admin = adminClient();
    let email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) {
      const found = await openAccess(admin, request, body?.access);
      if ("code" in found) return Response.json({ code: found.code }, { status: found.status });
      email = found.user.email ?? "";
    }

    const allow = async (key: string) => {
      const { data: allowed, error } = await admin.rpc("year22_allow", { p_key: key });
      if (error) throw error;
      return allowed as boolean;
    };
    const tooMany = () => Response.json({ code: "access_wait" }, { status: 429 });
    // Counted per connection and account, so guessing can't lock the real person out.
    if (!(await allow(limitKey("signin", `${ipOf(request)} ${email}`)))) return tooMany();

    const url = env("NEXT_PUBLIC_SUPABASE_URL");
    const opts = { auth: { persistSession: false, autoRefreshToken: false } };

    const check = createClient(url, env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), opts);
    const { error: pwError } = await check.auth.signInWithPassword({ email, password });
    // A new account's password is right but its email isn't confirmed yet: the code below confirms it.
    const unconfirmed = pwError?.code === "email_not_confirmed";
    if (unconfirmed && !(await allow(limitKey("unconfirmed", email)))) return tooMany();
    if (pwError && !unconfirmed) return Response.json({ code: pwError.code ?? "invalid_credentials", message: pwError.message }, { status: pwError.status ?? 400 });
    await check.auth.signOut({ scope: "local" }).catch(() => {});

    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error) return Response.json({ code: error.code, message: error.message }, { status: error.status ?? 500 });
    const otp = data.properties.email_otp;

    await sendEmail({ to: [email], ...codeEmail(otp) });
    // Length is set in Supabase (Auth → Email → "Email OTP Length"); the UI sizes its boxes from this.
    return Response.json({ email, length: otp.length });
  } catch (err) {
    console.error("[22] sign-in code failed", err);
    // Show the real cause locally; keep server details out of production responses.
    const detail = process.env.NODE_ENV === "production" ? undefined : err instanceof Error ? err.message : String(err);
    return Response.json({ code: "code_send_failed", detail }, { status: 500 });
  }
}
