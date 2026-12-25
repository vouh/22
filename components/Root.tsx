"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { sessionMsLeft } from "@/lib/limits";
import { configured, supabase } from "@/lib/supabase";
import type { User } from "@/lib/types";
import { AccessGate } from "./AccessGate";
import { AuthDialog } from "./AuthDialog";
import { Landing, type AuthMode } from "./Landing";
import { PublicLanding } from "./PublicLanding";
import { useLook } from "./Theme";
import { ToastProvider } from "./Toast";
import { Splash, YearApp, type Visit } from "./YearApp";

export function Root() {
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  // "Dashboard" on the policy pages leads here with sign-in already open.
  const [auth, setAuth] = useState<AuthMode | null>(() => (typeof window !== "undefined" && new URLSearchParams(location.search).get("open") === "dashboard" ? "signin" : null));

  const { loaded, code, forget, design, setLook } = useLook();
  const [visit, setVisit] = useState<Visit | null>(null); // a front page opened while signed in
  const mine = useRef(design); // their own look, as colours can be tried on the public page
  const [gate, setGate] = useState(false); // asking for an access code
  const fresh = useRef(true); // a new visit, or someone was signed in

  const openReset = useCallback(() => setAuth("reset"), []);

  useEffect(() => {
    if (new URLSearchParams(location.search).has("open")) history.replaceState(null, "", "/");
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const sb = supabase;
    if (!sb) return;
    let expiry: number | undefined;
    let endsAt = 0;
    // Sign this device out once SESSION_MS has passed since the code was entered.
    // (Deferred: Supabase calls must not run inside the auth callback.)
    const expireIn = (ms: number) => window.setTimeout(() => { void sb.auth.signOut({ scope: "local" }); }, ms);
    // Timers can stop while a device sleeps, so check again when the page is looked at.
    const onVisible = () => { if (!document.hidden && endsAt && Date.now() >= endsAt) { window.clearTimeout(expiry); expiry = expireIn(0); } };
    document.addEventListener("visibilitychange", onVisible);
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      window.clearTimeout(expiry);
      endsAt = 0;
      let u = session?.user;
      if (u && event !== "PASSWORD_RECOVERY") {
        const left = sessionMsLeft(u.last_sign_in_at);
        if (left <= 0) u = undefined;
        endsAt = Date.now() + left;
        expiry = expireIn(Math.max(0, left));
      }
      // Keep the same object while the account is unchanged, so token refreshes don't reload data.
      setUser((prev) => {
        if (!u) return null;
        const mustChange = u.app_metadata.must_change_password === true;
        if (prev?.id === u.id && prev.mustChange === mustChange) return prev;
        return { id: u.id, email: u.email ?? "", name: String(u.user_metadata.name ?? ""), owner: u.app_metadata.role === "owner", trusted: u.app_metadata.role === "owner" || !!u.app_metadata.added_by, mustChange };
      });
      if (event === "PASSWORD_RECOVERY") setAuth("recovery");
      else if (u && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) setAuth((m) => (m === "recovery" ? m : null));
      setReady(true);
    });
    return () => { window.clearTimeout(expiry); document.removeEventListener("visibilitychange", onVisible); data.subscription.unsubscribe(); };
  }, []);

  // Signed out, the site never assumes whose device this is: every visit, and every
  // sign-out, starts at the public page. Runs before painting.
  useLayoutEffect(() => {
    if (!ready || !loaded) return;
    if (user) { fresh.current = true; return; }
    if (!fresh.current) return;
    fresh.current = false;
    forget();
    setGate(false);
    setVisit(null);
  }, [ready, loaded, user, forget]);

  const go = (to: Visit | null) => {
    if (!visit) mine.current = design;
    else setLook({ design: mine.current });
    setVisit(to);
    window.scrollTo(0, 0);
  };

  // A temporary password has to be replaced before anything else opens.
  const mode = user?.mustChange ? "first" : auth;

  return (
    <ToastProvider>
      {!ready || !loaded ? <Splash /> : user && mode !== "recovery" && mode !== "first" ? (
        visit === "profile" ? <Landing onAuth={() => go(null)} onBack={() => go("public")} signedIn />
          : visit === "public" ? <PublicLanding onCreate={() => go(null)} onSite={() => go("profile")} onDashboard={() => go(null)} signedIn />
          : <YearApp key={user.id} user={user} openReset={openReset} onVisit={go} />
      ) : code ? <Landing onAuth={setAuth} onBack={() => { forget(); setGate(false); }} />
        : gate ? <AccessGate onBack={() => setGate(false)} onEmail={() => { setGate(false); setAuth("signin"); }} />
        : <PublicLanding onCreate={() => setAuth("signup")} onSite={() => setGate(true)} onDashboard={() => setAuth("signin")} />}
      {ready && mode && (
        <AuthDialog
          key={mode === "first" ? "first" : "auth"} mode={mode} access={code} userEmail={user?.email} onMode={setAuth} onDone={() => setAuth(null)}
          onClose={() => { if (mode === "first") void supabase?.auth.signOut({ scope: "local" }); else setAuth(null); }}
        />
      )}
    </ToastProvider>
  );
}
