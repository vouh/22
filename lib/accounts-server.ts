// Server-only: who is calling, and whether they own this site.
// Roles live in Supabase app_metadata, which users can't edit themselves.
import { createClient, type User } from "@supabase/supabase-js";
import { env } from "./resend";

export const adminClient = () =>
  createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

export type Admin = ReturnType<typeof adminClient>;

export const bearer = (request: Request) => /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";

/** The signed-in owner, or null for everyone else. Reads the live record, not the token's copy. */
export async function getOwner(request: Request, admin: Admin): Promise<User | null> {
  const token = bearer(request);
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return !error && data.user.app_metadata.role === "owner" ? data.user : null;
}

export const isSuspended = (u: User) => !!u.banned_until && Date.parse(u.banned_until) > Date.now();
