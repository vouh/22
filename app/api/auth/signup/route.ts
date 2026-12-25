import { after } from "next/server";
import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, createInvited } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { signupSchema } from "@/lib/schemas";
import { hashSignupToken, sameHash } from "@/lib/signup-server";

// Last step: the email was already confirmed, so the account is created ready to sign in.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const raw = await readJson(request);
  const parsed = parseBody(signupSchema, raw);
  if ("response" in parsed) return parsed.response;
  const { name, email, password, token } = parsed.data;

  try {
    const admin = adminClient();
    const [{ data: allowed, error }, { data: row, error: readError }] = await Promise.all([
      admin.rpc("year22_allow", { p_key: limitKey("signup-ip", ipOf(request)) }),
      admin.from("year22_signup_checks").select("verified_hash, verified_until").eq("email", email).maybeSingle(),
    ]);
    if (error) throw error;
    if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    if (readError) throw readError;
    if (!row?.verified_hash || !row.verified_until || Date.parse(row.verified_until) < Date.now() || !sameHash(row.verified_hash, hashSignupToken(email, token))) {
      return Response.json({ code: "email_unverified" }, { status: 400 });
    }

    const made = await createInvited(admin, { email, password, email_confirm: true, user_metadata: { name }, app_metadata: { terms_accepted_at: new Date().toISOString() } });
    if ("code" in made) return Response.json({ code: made.code }, { status: made.status });
    after(async () => { await admin.from("year22_signup_checks").delete().eq("email", email); });
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("[22] sign-up failed", err);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
}
