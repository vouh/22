// Server-only: keeps someone signed in for SESSION_MS after they last used the app.
// The moment they were last active is in a signed cookie that page scripts can't read. It is tied to
// one sign-in, so it is worthless without that sign-in's own token.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { SESSION_MS } from "./limits";
import { env } from "./resend";

const COOKIE = "mustar_session";
/** Lets a last save through while the browser signs out. */
const GRACE_MS = 60_000;

/** Which sign-in a token belongs to. Only read after Supabase has accepted the token. */
function sessionId(token: string): string {
  try { return String(JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).session_id ?? ""); } catch { return ""; }
}

const sign = (user: User, token: string, at: string) =>
  createHmac("sha256", env("SUPABASE_SERVICE_ROLE_KEY")).update(`mustar-session:${user.id}:${sessionId(token)}:${at}`).digest("base64url");

/** When this sign-in was last active according to its cookie, or 0. */
function lastActive(request: Request, user: User, token: string) {
  const value = (request.headers.get("cookie") ?? "").split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
  const [at, given = ""] = value.split(".");
  if (!/^\d{13}$/.test(at)) return 0;
  const a = Buffer.from(given);
  const b = Buffer.from(sign(user, token, at));
  return a.length === b.length && timingSafeEqual(a, b) ? Number(at) : 0;
}

/** Past the limit since signing in and since the last activity. */
export const sessionOver = (request: Request, user: User, token: string) =>
  Date.now() > Math.max(Date.parse(user.last_sign_in_at ?? "") || 0, lastActive(request, user, token)) + SESSION_MS + GRACE_MS;

/** The Set-Cookie value that starts the time again from now. */
export function activeCookie(user: User, token: string) {
  const at = String(Date.now());
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${at}.${sign(user, token, at)}; Path=/; Max-Age=${SESSION_MS / 1000}; HttpOnly; SameSite=Strict${secure}`;
}
