import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { signupCheckSchema } from "@/lib/schemas";
import { hashSignupCode, hashSignupToken, newSignupToken, sameHash, verifiedUntil } from "@/lib/signup-server";

// Step 2: the emailed code proves the person can open that inbox. A short token then allows the account to be created.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const parsed = parseBody(signupCheckSchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { email, code } = parsed.data;

  try {
    const admin = adminClient();
    const [{ data: allowed, error: limitError }, { data: row, error }] = await Promise.all([
      admin.rpc("year22_allow", { p_key: limitKey("signup-check", `${ipOf(request)} ${email}`) }),
      admin.from("year22_signup_checks").select("code_hash, tries, expires_at").eq("email", email).maybeSingle(),
    ]);
    if (limitError) throw limitError;
    if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    if (error) throw error;
    if (!row || Date.parse(row.expires_at) < Date.now() || row.tries >= 5) return Response.json({ code: "otp_expired" }, { status: 400 });
    if (!sameHash(row.code_hash, hashSignupCode(email, code))) {
      await admin.from("year22_signup_checks").update({ tries: row.tries + 1 }).eq("email", email);
      return Response.json({ code: "otp_expired" }, { status: 400 });
    }

    const token = newSignupToken();
    const { error: saveError } = await admin.from("year22_signup_checks").update({
      verified_hash: hashSignupToken(email, token),
      verified_until: verifiedUntil(),
      code_hash: "",
      tries: 0,
    }).eq("email", email);
    if (saveError) throw saveError;
    return Response.json({ token });
  } catch (err) {
    console.error("[22] signup check failed", err);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
}
