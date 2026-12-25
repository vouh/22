// Server-only: access codes. A code opens someone's look and stands in for their
// email at sign-in; the password and emailed code are still needed after it.
import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { isSuspended, type Admin } from "./accounts-server";

/** One key per connection. x-real-ip is set by Vercel, so callers can't choose it. */
export const limitKey = (kind: string, value: string) => `${kind}:${createHash("sha256").update(value).digest("hex").slice(0, 32)}`;
export const ipOf = (request: Request) => request.headers.get("x-real-ip") ?? "local";

export const cleanCode = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The person behind a code, or the error to show. Wrong codes count towards a wait. */
export async function openAccess(admin: Admin, request: Request, raw: unknown): Promise<{ user: User } | { code: string; status: number }> {
  const unknown = { code: "access_unknown", status: 404 };
  const code = cleanCode(raw);
  if (!/^\d{4}$/.test(code)) return unknown;
  const { data, error } = await admin.rpc("year22_open_access", { p_key: limitKey("ip", ipOf(request)), p_code: code });
  if (error) throw error;
  if (data.status === "wait") return { code: "access_wait", status: 429 };
  if (data.status !== "ok") return unknown;
  const { data: found, error: userError } = await admin.auth.admin.getUserById(data.user_id);
  if (userError) throw userError;
  return isSuspended(found.user) ? unknown : { user: found.user };
}

export async function accessCode(admin: Admin, userId: string, fresh = false): Promise<string> {
  const { data, error } = await admin.rpc("year22_access_code", { p_user: userId, p_new: fresh });
  if (error) throw error;
  return data;
}
