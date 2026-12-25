import { createClient } from "@supabase/supabase-js";
import type { Design } from "./design";
import { REQUEST_HEADER, REQUEST_VALUE } from "./limits";
import { HERO_BUCKET, heroPath } from "./pictures";
import type { Account, State, User } from "./types";

const siteHeaders = { "Content-Type": "application/json", [REQUEST_HEADER]: REQUEST_VALUE };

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

export async function saveState(_user: User, state: State) {
  void _user;
  await api("/api/state", "POST", { state });
}

/** Sign-in lasts this long; after that the code is asked for again. */
export const SESSION_MS = 3 * 60 * 60 * 1000;
export const sessionMsLeft = (lastSignInAt?: string) =>
  lastSignInAt ? Date.parse(lastSignInAt) + SESSION_MS - Date.now() : 0;

/** Steps 1–2: the server finds the account by access code or email, checks the password and emails a one-time code. */
export async function sendCode(who: { access: string } | { email: string }, password: string): Promise<{ email: string; length: number }> {
  client();
  const res = await fetch("/api/auth/code", { method: "POST", headers: siteHeaders, body: JSON.stringify({ ...who, password }) });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  return res.json();
}

export const startSignup = (email: string) => post<{ ok: true; length: number }>("/api/auth/signup/start", { email });
export const checkSignup = (email: string, code: string) => post<{ token: string }>("/api/auth/signup/check", { email, code });

/** Creates the account after the email code was checked, then starts the session. */
export async function signUp(a: { name: string; email: string; password: string; accepted: boolean; token: string }) {
  await post<{ ok: true }>("/api/auth/signup", a);
  const { error } = await client().auth.signInWithPassword({ email: a.email, password: a.password });
  if (error) throw error;
}

/** Step 3: the code starts the real session. */
export const verifyCode = async (email: string, token: string) => {
  const { error } = await client().auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
};

export const signOut = () => client().auth.signOut();

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: siteHeaders, body: JSON.stringify(body) });
  if (!res.ok) throw await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
  return res.json();
}

/** The look behind an access code. The image is empty when `hero` is already the current version. */
export const openAccess = (code: string, hero: string) => post<{ design: Design; image: string; owner: boolean }>("/api/access", { code, hero });
export const sendAccessCode = (email: string) => post<{ ok: true }>("/api/access/forgot", { email });

/** Forgot password, step 1: the server emails a reset code via Resend. */
export async function sendResetCode(email: string) {
  client();
  const res = await fetch("/api/auth/reset", { method: "POST", headers: siteHeaders, body: JSON.stringify({ email }) });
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
    headers: { ...siteHeaders, Authorization: `Bearer ${data.session?.access_token ?? ""}` },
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
export async function saveHero(_user: User, image: string) {
  void _user;
  await api("/api/hero", "POST", { image });
}
export async function removeHero(_user: User) {
  void _user;
  await api("/api/hero", "DELETE");
}

// Owner only; the server refuses everyone else.
export const listAccounts = () => api<Account[]>("/api/accounts", "GET");
export const addAccount = (a: { name: string; email: string; password: string }) => api<Account>("/api/accounts", "POST", a);
export const suspendAccount = (id: string, suspended: boolean) => api<Account>("/api/accounts", "PATCH", { id, suspended });
export const resetAccountPassword = (id: string, password: string) => api<Account>("/api/accounts", "PATCH", { id, password });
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
      terms_required: "Tick the box to accept the Terms of Use and Privacy Policy.",
      weak_password: "Use 6 to 72 characters, with a capital letter, a number and a special character.",
      validation_failed: "Check the details and try again.",
      bad_request: "That request was blocked. Refresh the page and try again.",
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
      email_unverified: "Verify your email first, then create the account.",
      otp_disabled: "Email codes are turned off in Supabase Auth settings.",
      code_send_failed: "Couldn't send the code email. Try again in a moment.",
      not_configured: "Sign-in isn't set up yet: add the Supabase keys to .env.local.",
    } as Record<string, string>)[e?.code ?? ""] ||
    (e?.message === "Failed to fetch" ? "No internet connection. Check it and try again." : null) ||
    `Something went wrong (${e?.message || "unknown error"}).`
  );
}
