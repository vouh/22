import { accessCode, ipOf, limitKey } from "@/lib/access-server";
import { adminClient, isSuspended } from "@/lib/accounts-server";
import { accessEmail } from "@/lib/email-templates";
import { sendEmail } from "@/lib/resend";

// Emails someone their access code. The answer is the same whether or not the account exists.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ code: "validation_failed" }, { status: 400 });

  try {
    const admin = adminClient();
    for (const key of [limitKey("forgot-ip", ipOf(request)), limitKey("forgot", email)]) {
      const { data: allowed, error } = await admin.rpc("year22_allow", { p_key: key });
      if (error) throw error;
      if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    }
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user && !isSuspended(user)) await sendEmail({ to: [email], ...accessEmail(await accessCode(admin, user.id)) });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[22] forgot access code failed", err);
    return Response.json({ code: "code_send_failed" }, { status: 500 });
  }
}
