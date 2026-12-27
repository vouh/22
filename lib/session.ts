// Browser side of the 12-hour sign-in. The server decides (lib/session-server.ts); this copy lets the app sign out on time.
import { SESSION_MS } from "./limits";
import { keepSession } from "./supabase";

const KEY = "22.active";
const EVERY = 5 * 60 * 1000; // tell the server at most this often
type Who = { id: string; last_sign_in_at?: string };

/** The last activity the server knows about. Shared by every tab. */
function lastActive(u: Who) {
  let at = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { id?: string; at?: number };
    if (saved.id === u.id && typeof saved.at === "number") at = saved.at;
  } catch {}
  return at;
}

export const sessionMsLeft = (u: Who) => Math.max(Date.parse(u.last_sign_in_at ?? "") || 0, lastActive(u)) + SESSION_MS - Date.now();

let sending = false;
/** Starts the 12 hours again. True when the server agreed. */
export async function touchSession(u: Who) {
  const now = Date.now();
  if (sending || !navigator.onLine || now - lastActive(u) < EVERY) return false;
  sending = true;
  try {
    await keepSession();
    localStorage.setItem(KEY, JSON.stringify({ id: u.id, at: now }));
    return true;
  } catch { return false; } // the next tap tries again
  finally { sending = false; }
}
