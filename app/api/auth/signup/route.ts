import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, createInvited } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { signupSchema } from "@/lib/schemas";

// Anyone can create their own account from the public page. The email stays unconfirmed
// until the first emailed code is entered, so nobody can use an address that isn't theirs.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const raw = await readJson(request);
  const parsed = parseBody(signupSchema, raw);
  if ("response" in parsed) return parsed.response;
  const { name, email, password } = parsed.data;

  try {
    const admin = adminClient();
    const { data: allowed, error } = await admin.rpc("year22_allow", { p_key: limitKey("signup-ip", ipOf(request)) });
    if (error) throw error;
    if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    const made = await createInvited(admin, { email, password, email_confirm: false, user_metadata: { name }, app_metadata: { terms_accepted_at: new Date().toISOString() } });
    if ("code" in made) return Response.json({ code: made.code }, { status: made.status });
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("[22] sign-up failed", err);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
}
