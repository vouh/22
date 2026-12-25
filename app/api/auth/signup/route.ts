import { ipOf, limitKey } from "@/lib/access-server";
import { adminClient, createInvited } from "@/lib/accounts-server";

// Anyone can create their own account from the public page. The email stays unconfirmed
// until the first emailed code is entered, so nobody can use an address that isn't theirs.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { name?: unknown; email?: unknown; password?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!name || email.length > 200 || !/^\S+@\S+\.\S+$/.test(email)) return Response.json({ code: "validation_failed" }, { status: 400 });
  if (password.length < 6) return Response.json({ code: "weak_password" }, { status: 400 });

  try {
    const admin = adminClient();
    const { data: allowed, error } = await admin.rpc("year22_allow", { p_key: limitKey("signup-ip", ipOf(request)) });
    if (error) throw error;
    if (!allowed) return Response.json({ code: "access_wait" }, { status: 429 });
    const made = await createInvited(admin, { email, password, email_confirm: false, user_metadata: { name } });
    if ("code" in made) return Response.json({ code: made.code }, { status: made.status });
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("[22] sign-up failed", err);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
}
