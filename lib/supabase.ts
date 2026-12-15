import { createClient } from "@supabase/supabase-js";
import type { State, User } from "./types";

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

export const signIn = async (email: string, password: string) => {
  const { error } = await client().auth.signInWithPassword({ email, password });
  if (error) throw error;
};

/** Returns true when the account still needs its email confirmed before it can sign in. */
export const signUp = async (email: string, password: string) => {
  const { data, error } = await client().auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
  if (error) throw error;
  return !data.session;
};

export const signOut = () => client().auth.signOut();

export const resetPassword = async (email: string) => {
  const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: location.origin });
  if (error) throw error;
};

export const updatePassword = async (password: string) => {
  const { error } = await client().auth.updateUser({ password });
  if (error) throw error;
};

export function authMessage(err: unknown) {
  const e = err as { code?: string; message?: string };
  return (
    ({
      invalid_credentials: "Wrong email or password.",
      email_not_confirmed: "Confirm your email first — check your inbox for the link.",
      user_already_exists: "That email already has an account. Sign in instead.",
      email_exists: "That email already has an account. Sign in instead.",
      weak_password: "Use at least 6 characters for your password.",
      validation_failed: "That email address doesn't look right.",
      email_address_invalid: "That email address doesn't look right.",
      over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
      over_email_send_rate_limit: "Too many emails sent. Wait a minute and try again.",
      signup_disabled: "New sign-ups are turned off for 22.",
      same_password: "Pick a password that's different from your old one.",
      not_configured: "Sign-in isn't set up yet: add the Supabase keys to .env.local.",
    } as Record<string, string>)[e?.code ?? ""] ||
    (e?.message === "Failed to fetch" ? "No internet connection. Check it and try again." : null) ||
    `Something went wrong (${e?.message || "unknown error"}).`
  );
}
