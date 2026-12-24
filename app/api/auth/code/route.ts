import { createClient } from "@supabase/supabase-js";
import { codeEmail } from "@/lib/email-templates";
import { env, sendEmail } from "@/lib/resend";

// Sign-in step 2: checks the password, has Supabase generate a one-time code
// without emailing it, and sends that code through Resend instead.
// The browser then finishes with supabase.auth.verifyOtp({ type: "email" }).
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) return Response.json({ code: "invalid_credentials" }, { status: 400 });

  try {
    const url = env("NEXT_PUBLIC_SUPABASE_URL");
    const opts = { auth: { persistSession: false, autoRefreshToken: false } };

    const check = createClient(url, env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), opts);
    const { error: pwError } = await check.auth.signInWithPassword({ email, password });
    if (pwError) return Response.json({ code: pwError.code ?? "invalid_credentials", message: pwError.message }, { status: pwError.status ?? 400 });
    await check.auth.signOut({ scope: "local" }).catch(() => {});

    const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"), opts);
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error) return Response.json({ code: error.code, message: error.message }, { status: error.status ?? 500 });
    const otp = data.properties.email_otp;

    await sendEmail({ to: [email], ...codeEmail(otp) });
    // Length is set in Supabase (Auth → Email → "Email OTP Length"); the UI sizes its boxes from this.
    return Response.json({ ok: true, length: otp.length });
  } catch (err) {
    console.error("[22] sign-in code failed", err);
    // Show the real cause locally; keep server details out of production responses.
    const detail = process.env.NODE_ENV === "production" ? undefined : err instanceof Error ? err.message : String(err);
    return Response.json({ code: "code_send_failed", detail }, { status: 500 });
  }
}
