"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { configured, sessionMsLeft, supabase } from "@/lib/supabase";
import type { User } from "@/lib/types";
import { AccessGate } from "./AccessGate";
import { AuthDialog } from "./AuthDialog";
import { Landing, type AuthMode } from "./Landing";
import { useLook } from "./Theme";
import { ToastProvider } from "./Toast";
import { Splash, YearApp } from "./YearApp";

export function Root() {
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  const [auth, setAuth] = useState<AuthMode | null>(null);

  const { loaded, code, forget } = useLook();
  const [firstTime, setFirstTime] = useState(false); // signing in with an email, before having a code
  const fresh = useRef(true); // a new visit, or someone was signed in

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
      setUser((prev) => {
        if (!u) return null;
        const mustChange = u.app_metadata.must_change_password === true;
        if (prev?.id === u.id && prev.mustChange === mustChange) return prev;
        return { id: u.id, email: u.email ?? "", name: String(u.user_metadata.name ?? ""), owner: u.app_metadata.role === "owner", mustChange };
      });
      if (event === "PASSWORD_RECOVERY") setAuth("recovery");
      else if (u && event === "SIGNED_IN") setAuth((m) => (m === "recovery" ? m : null));
      setReady(true);
    });
    return () => { window.clearTimeout(expiry); data.subscription.unsubscribe(); };
  }, []);

  // Signed out, the site never assumes whose device this is: every visit, and every
  // sign-out, starts at the access code page in the original look. Runs before painting.
  useLayoutEffect(() => {
    if (!ready || !loaded) return;
    if (user) { fresh.current = true; return; }
    if (!fresh.current) return;
    fresh.current = false;
    forget();
    setFirstTime(false);
  }, [ready, loaded, user, forget]);

  // A temporary password has to be replaced before anything else opens.
  const mode = user?.mustChange ? "first" : auth;

  return (
    <ToastProvider>
      {!ready || !loaded ? <Splash /> : user && mode !== "recovery" && mode !== "first" ? <YearApp key={user.id} user={user} openReset={openReset} /> : code || mode || firstTime ? <Landing onAuth={setAuth} onBack={() => { forget(); setFirstTime(false); }} />
        : <AccessGate onFirstTime={() => { setFirstTime(true); setAuth("signin"); }} />}
      {ready && mode && (
        <AuthDialog
          key={mode === "first" ? "first" : "auth"} mode={mode} access={code} userEmail={user?.email} onMode={setAuth} onDone={() => setAuth(null)}
          onClose={() => { if (mode === "first") void supabase?.auth.signOut({ scope: "local" }); else setAuth(null); }}
        />
      )}
    </ToastProvider>
  );
}
