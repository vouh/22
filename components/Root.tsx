"use client";

import { useCallback, useEffect, useState } from "react";
import { configured, sessionMsLeft, supabase } from "@/lib/supabase";
import type { User } from "@/lib/types";
import { AuthDialog } from "./AuthDialog";
import { Landing, type AuthMode } from "./Landing";
import { ToastProvider } from "./Toast";
import { Splash, YearApp } from "./YearApp";

export function Root() {
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  const [auth, setAuth] = useState<AuthMode | null>(null);

  const openReset = useCallback(() => setAuth("reset"), []);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const sb = supabase;
    if (!sb) return;
    let expiry: number | undefined;
    // Sign this device out once 3 hours have passed since the code was entered.
    // (Deferred: Supabase calls must not run inside the auth callback.)
    const expireIn = (ms: number) => window.setTimeout(() => { void sb.auth.signOut({ scope: "local" }); }, ms);
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      window.clearTimeout(expiry);
      let u = session?.user;
      if (u && event !== "PASSWORD_RECOVERY") {
        const left = sessionMsLeft(u.last_sign_in_at);
        if (left <= 0) u = undefined;
        expiry = expireIn(Math.max(0, left));
      }
      // Keep the same object while the account is unchanged, so token refreshes don't reload data.
      setUser((prev) => (u ? (prev?.id === u.id ? prev : { id: u.id, email: u.email ?? "" }) : null));
      if (event === "PASSWORD_RECOVERY") setAuth("recovery");
      else if (u && event === "SIGNED_IN") setAuth((m) => (m === "recovery" ? m : null));
      setReady(true);
    });
    return () => { window.clearTimeout(expiry); data.subscription.unsubscribe(); };
  }, []);

  return (
    <ToastProvider>
      {!ready ? <Splash /> : user && auth !== "recovery" ? <YearApp key={user.id} user={user} openReset={openReset} /> : <Landing onAuth={setAuth} />}
      {ready && auth && <AuthDialog mode={auth} userEmail={user?.email} onMode={setAuth} onClose={() => setAuth(null)} />}
    </ToastProvider>
  );
}
