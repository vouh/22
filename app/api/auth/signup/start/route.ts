import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, findByEmail } from "@/lib/accounts-server";
import { codeEmail } from "@/lib/email-templates";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { sendEmail } from "@/lib/resend";
import { emailOnlySchema } from "@/lib/schemas";
import { hashSignupCode, newSignupCode, SIGNUP_CODE_LEN, signupExpiry } from "@/lib/signup-server";

const COOLDOWN_MS = 25_000;

// Step 1 of creating an account: email a code so the address is checked before anything else is asked.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const parsed = parseBody(emailOnlySchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { email } = parsed.data;

  try {
    const admin = adminClient();
    const limits = await Promise.all([limitKey("signup-ip", ipOf(request)), limitKey("signup-email", email)].map((key) => admin.rpc("year22_allow", { p_key: key })));
    for (const { data: allowed, error } of limits) {
      if (error) throw error;
      if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    }
    const [taken, { data: row, error: readError }] = await Promise.all([
      findByEmail(admin, email),
      admin.from("year22_signup_checks").select("sent_at").eq("email", email).maybeSingle(),
    ]);
    if (taken) return Response.json({ code: "account_exists" }, { status: 409 });
    if (readError) throw readError;
    if (row?.sent_at && Date.now() - Date.parse(row.sent_at) < COOLDOWN_MS) return Response.json({ ok: true, length: SIGNUP_CODE_LEN });

    const code = newSignupCode();
    const { error } = await admin.from("year22_signup_checks").upsert({
      email,
      code_hash: hashSignupCode(email, code),
      tries: 0,
      expires_at: signupExpiry(),
      verified_hash: null,
      verified_until: null,
      sent_at: new Date().toISOString(),
    });
    if (error) throw error;
    await sendEmail({ to: [email], ...codeEmail(code, "signup") });
    return Response.json({ ok: true, length: SIGNUP_CODE_LEN });
  } catch (err) {
    console.error("[22] signup code failed", err);
    return Response.json({ code: "code_send_failed" }, { status: 500 });
  }
}
