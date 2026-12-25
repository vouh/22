import { accessCode, ipOf, limitKey } from "@/lib/access-server";
import { adminClient, findByEmail, isSuspended } from "@/lib/accounts-server";
import { accessEmail } from "@/lib/email-templates";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { sendEmail } from "@/lib/resend";
import { emailOnlySchema } from "@/lib/schemas";

// Emails someone their access code, or says that no account uses that email.
// Limited per connection and per email, so it can't be used to test long lists of addresses.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const parsed = parseBody(emailOnlySchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { email } = parsed.data;

  try {
    const admin = adminClient();
    for (const key of [limitKey("forgot-ip", ipOf(request)), limitKey("forgot", email)]) {
      const { data: allowed, error } = await admin.rpc("year22_allow", { p_key: key });
      if (error) throw error;
      if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    }
    const user = await findByEmail(admin, email);
    if (!user) return Response.json({ code: "no_account" }, { status: 404 });
    if (isSuspended(user)) return Response.json({ code: "user_banned" }, { status: 403 });
    await sendEmail({ to: [email], ...accessEmail(await accessCode(admin, user.id)) });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[22] forgot access code failed", err);
    return Response.json({ code: "code_send_failed" }, { status: 500 });
  }
}
