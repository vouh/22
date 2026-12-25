// Server-only: who is calling, and whether they own this site.
// Roles live in Supabase app_metadata, which users can't edit themselves.
import { createClient, type AdminUserAttributes, type User } from "@supabase/supabase-js";
import { sessionMsLeft } from "./limits";
import { env } from "./resend";

export const adminClient = () =>
  createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

export type Admin = ReturnType<typeof adminClient>;

export const bearer = (request: Request) => /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";

/** Past the sign-in limit. The extra minute lets a last save through while the browser signs out. */
export const sessionOver = (u: User) => sessionMsLeft(u.last_sign_in_at) < -60_000;

/** The signed-in owner, or null for everyone else. Reads the live record, not the token's copy. */
export async function getOwner(request: Request, admin: Admin): Promise<User | null> {
  const token = bearer(request);
  if (!token || token.length > 4096) return null;
  const { data, error } = await admin.auth.getUser(token);
  return !error && !sessionOver(data.user) && data.user.app_metadata.role === "owner" ? data.user : null;
}

/** Creates an account. The database refuses new users unless their email was just invited (supabase/schema.sql). */
export async function createInvited(admin: Admin, attributes: AdminUserAttributes & { email: string }): Promise<{ user: User } | { code: string; status: number }> {
  const { email } = attributes;
  const { error: inviteError } = await admin.from("year22_invites").upsert({ email, created_at: new Date().toISOString() });
  if (inviteError) { console.error("[22] invite failed", inviteError); return { code: "accounts_not_ready", status: 500 }; }
  let made = false;
  try {
    const { data, error } = await admin.auth.admin.createUser(attributes);
    if (!error) { made = true; return { user: data.user }; }
    console.error("[22] account not created", error);
    return { code: error.code === "email_exists" ? "account_exists" : error.code ?? "accounts_failed", status: error.status ?? 500 };
  } finally {
    if (!made) await admin.from("year22_invites").delete().eq("email", email); // the database removes a used invite itself
  }
}

/** The owner and people they added can send reminders to other addresses; others only to themselves. */
export const isTrusted = (u: User) => u.app_metadata.role === "owner" || !!u.app_metadata.added_by;

/** The account with this email, or null. Goes through every page of accounts. */
export async function findByEmail(admin: Admin, email: string): Promise<User | null> {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user || data.users.length < 1000) return user ?? null;
  }
}

export const isSuspended = (u: User) => !!u.banned_until && Date.parse(u.banned_until) > Date.now();
