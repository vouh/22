import { createClient } from "@supabase/supabase-js";
import type { Design } from "./design";
import { HERO_BUCKET, heroPath } from "./pictures";
import type { Account, State, User } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const configured = !!url && !!key;
export const supabase = configured ? createClient(url!, key!) : null;

const TABLE = "year22";

function client() {
  if (!supabase) throw Object.assign(new Error("Supabase is not configured"), { code: "not_configured" });
  return supabase;
}

export async function loadState(u: User): Promise<State | null> {
  const { data, error } = await client().from(TABLE).select("state").eq("user_id", u.id).maybeSingle();
  if (error) throw error;
  return (data?.state as State) ?? null;
}

export async function saveState(u: User, state: State) {
  const { error } = await client()
    .from(TABLE)
    .upsert({ user_id: u.id, email: u.email, state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Sign-in lasts this long; after that the code is asked for again. */
export const SESSION_MS = 3 * 60 * 60 * 1000;
export const sessionMsLeft = (lastSignInAt?: string) =>
  lastSignInAt ? Date.parse(lastSignInAt) + SESSION_MS - Date.now() : 0;

/** Steps 1–2: the server finds the account by access code or email, checks the password and emails a one-time code. */
export async function sendCode(who: { access: string } | { email: string }, password: string): Promise<{ email: string; length: number }> {
  client();
  const res = await fetch("/api/auth/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...who, password }) });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  return res.json();
}

/** Creates the person's own account; signing in with an emailed code comes next. */
export const signUp = (a: { name: string; email: string; password: string }) => post<{ ok: true }>("/api/auth/signup", a);

/** Step 3: the code starts the real session. */
export const verifyCode = async (email: string, token: string) => {
  const { error } = await client().auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
};

export const signOut = () => client().auth.signOut();

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  return res.json();
}

/** The look behind an access code. The image is empty when `hero` is already the current version. */
export const openAccess = (code: string, hero: string) => post<{ design: Design; image: string; owner: boolean }>("/api/access", { code, hero });
export const sendAccessCode = (email: string) => post<{ ok: true }>("/api/access/forgot", { email });

/** Forgot password, step 1: the server emails a reset code via Resend. */
export async function sendResetCode(email: string) {
  client();
  const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
}

/** Step 2: the reset code signs in, so updatePassword() can save the new password. */
export const verifyResetCode = async (email: string, token: string) => {
  const { error } = await client().auth.verifyOtp({ email, token, type: "recovery" });
  if (error) throw error;
};

/** Calls one of this site's own routes as the signed-in user. */
async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const { data } = await client().auth.getSession();
  const res = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  return res.json();
}

export const updatePassword = async (password: string) => {
  await api("/api/auth/password", "POST", { password });
  // Picks up that a temporary password has been replaced.
  const { error } = await client().auth.refreshSession();
  if (error) throw error;
};

export const myAccessCode = async () => (await api<{ access: string }>("/api/access/mine", "GET")).access;
export const newAccessCode = async () => (await api<{ access: string }>("/api/access/mine", "POST")).access;

// The person's own hero image, in a private bucket where they can only reach their own file.
const OLD_HEROES = "year22_heroes"; // where pictures were kept before the bucket
const pictures = () => client().storage.from(HERO_BUCKET);

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export async function loadHero(u: User): Promise<string> {
  const { data: old, error: oldError } = await client().from(OLD_HEROES).select("image").eq("user_id", u.id).maybeSingle();
  if (oldError) throw oldError;
  if (old?.image) {
    await saveHero(u, old.image).catch((err) => console.warn("[22] moving the picture failed:", err));
    return old.image;
  }
  const { data, error } = await pictures().download(heroPath(u.id));
  if (error) throw error;
  return toDataUrl(data);
}
export async function saveHero(u: User, image: string) {
  const file = await (await fetch(image)).blob();
  // Each device keeps its own copy, so the file itself isn't cached and a new picture shows at once.
  const { error } = await pictures().upload(heroPath(u.id), file, { upsert: true, contentType: "image/jpeg", cacheControl: "0" });
  if (error) throw error;
  const { error: oldError } = await client().from(OLD_HEROES).delete().eq("user_id", u.id);
  if (oldError) throw oldError;
}
export async function removeHero(u: User) {
  const { error } = await pictures().remove([heroPath(u.id)]);
  if (error) throw error;
  const { error: oldError } = await client().from(OLD_HEROES).delete().eq("user_id", u.id);
  if (oldError) throw oldError;
}

// Owner only; the server refuses everyone else.
export const listAccounts = () => api<Account[]>("/api/accounts", "GET");
export const addAccount = (a: { name: string; email: string; password: string }) => api<Account>("/api/accounts", "POST", a);
export const suspendAccount = (id: string, suspended: boolean) => api<Account>("/api/accounts", "PATCH", { id, suspended });
export const deleteAccount = (id: string) => api<{ ok: true }>("/api/accounts", "DELETE", { id });

export function authMessage(err: unknown) {
  const e = err as { code?: string; message?: string; detail?: string };
  if (e?.code === "code_send_failed" && e.detail) return `Couldn't send the code email: ${e.detail}`;
  return (
    ({
      invalid_credentials: "Those sign-in details aren't right. Check them and try again.",
      no_account: "No account uses that email. Check it for typos, or create an account.",
      access_unknown: "That code isn't right. Check it and try again.",
      access_wait: "Too many tries. Wait 15 minutes and try again.",
      access_failed: "Couldn't check the code. Try again in a moment.",
      email_not_confirmed: "Confirm your email first — check your inbox for the link.",
      user_already_exists: "That email already has an account. Sign in instead.",
      email_exists: "That email already has an account. Sign in instead.",
      weak_password: "Use at least 6 characters for your password.",
      validation_failed: "That email address doesn't look right.",
      email_address_invalid: "That email address doesn't look right.",
      over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
      over_email_send_rate_limit: "Too many emails sent. Wait a minute and try again.",
      signup_disabled: "New sign-ups are turned off right now.",
      same_password: "Pick a password that's different from your old one.",
      user_banned: "This account is suspended.",
      session_expired: "You've been signed out. Sign in again.",
      password_failed: "Couldn't finish changing your password. Try again with a different one.",
      not_owner: "Only the owner can manage accounts.",
      account_exists: "That email already has an account. Sign in instead.",
      account_not_found: "That account is no longer here.",
      accounts_not_ready: "Accounts aren't set up in the database yet. Run supabase/schema.sql in Supabase first.",
      accounts_failed: "That didn't work. Try again in a moment.",
      otp_expired: "That code is wrong or has expired. Send a new one.",
      otp_disabled: "Email codes are turned off in Supabase Auth settings.",
      code_send_failed: "Couldn't send the code email. Try again in a moment.",
      not_configured: "Sign-in isn't set up yet: add the Supabase keys to .env.local.",
    } as Record<string, string>)[e?.code ?? ""] ||
    (e?.message === "Failed to fetch" ? "No internet connection. Check it and try again." : null) ||
    `Something went wrong (${e?.message || "unknown error"}).`
  );
}
