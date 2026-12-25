import { adminClient } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson, signedIn } from "@/lib/guard";
import { env } from "@/lib/resend";
import { passwordOnlySchema } from "@/lib/schemas";

// Sets the caller's own password, then clears the "must change password" mark
// that new accounts start with. Only a password Supabase accepted clears it.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const parsed = parseBody(passwordOnlySchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { password } = parsed.data;

  try {
    // With the user's own token, Supabase keeps this session signed in and rejects the old password.
    const res = await fetch(`${env("NEXT_PUBLIC_SUPABASE_URL")}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const user = await res.json().catch(() => ({}));
    if (!res.ok) return Response.json({ code: user.error_code ?? user.code ?? "password_failed" }, { status: res.status });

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
