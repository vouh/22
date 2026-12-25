import { adminClient, bearer } from "@/lib/accounts-server";
import { env } from "@/lib/resend";

// Sets the caller's own password, then clears the "must change password" mark
// that new accounts start with. Only a password Supabase accepted clears it.
export async function POST(request: Request) {
  const token = bearer(request);
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!token) return Response.json({ code: "session_expired" }, { status: 401 });
  if (password.length < 6) return Response.json({ code: "weak_password" }, { status: 400 });

  try {
    // With the user's own token, Supabase keeps this session signed in and rejects the old password.
    const res = await fetch(`${env("NEXT_PUBLIC_SUPABASE_URL")}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const user = await res.json().catch(() => ({}));
    if (!res.ok) return Response.json({ code: user.error_code ?? user.code, message: user.msg ?? user.message }, { status: res.status });

    if (user.app_metadata?.must_change_password) {
      const { error } = await adminClient().auth.admin.updateUserById(user.id, { app_metadata: { must_change_password: false } });
      if (error) throw error;
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[22] password change failed", err);
    return Response.json({ code: "password_failed" }, { status: 500 });
  }
}
