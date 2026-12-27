"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cleanDesign } from "@/lib/design";
import { sessionMsLeft, touchSession } from "@/lib/session";
import { configured, loadHero, loadState, supabase } from "@/lib/supabase";
import type { User } from "@/lib/types";
import { AccessGate } from "./AccessGate";
import { AuthDialog } from "./AuthDialog";
import { Landing, type AuthMode } from "./Landing";
import { PublicLanding } from "./PublicLanding";
import { useLook } from "./Theme";
import { ToastProvider } from "./Toast";
import { Splash, YearApp, type Visit } from "./YearApp";

const PAGE = "22.page"; // which page this tab was on, so a refresh stays there

/** Links and notifications lead to the dashboard, and so does refreshing it. Opening the app leads to the person's profile. */
function opensDashboard() {
  const params = new URLSearchParams(location.search);
  if (["open", "view", "done"].some((k) => params.has(k))) return true;
  const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  try { return nav?.type === "reload" && sessionStorage.getItem(PAGE) === "dashboard"; } catch { return false; }
}

export function Root() {
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  // "Dashboard" on the policy pages leads here with sign-in already open.
  const [auth, setAuth] = useState<AuthMode | null>(() => (typeof window !== "undefined" && new URLSearchParams(location.search).get("open") === "dashboard" ? "signin" : null));

  const { loaded, code, forget, design, heroVersion, setLook } = useLook();
  const [visit, setVisit] = useState<Visit | null>(null); // a front page opened while signed in
  const mine = useRef(design); // their own look, as colours can be tried on the public page
  const [gate, setGate] = useState(false); // asking for an access code
  const direct = useRef<boolean | null>(null); // this visit goes straight to the dashboard
  const fresh = useRef(true); // a new visit, or someone was signed in

  const openReset = useCallback(() => setAuth("reset"), []);

  useEffect(() => {
    direct.current ??= opensDashboard();
    if (new URLSearchParams(location.search).has("open")) history.replaceState(null, "", "/");
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const sb = supabase;
    if (!sb) return;
    let expiry: number | undefined;
    let current: { id: string; last_sign_in_at?: string } | null = null;
    // Sign this device out once SESSION_MS has passed since it was last used. Another tab may have been
    // used since, so the time left is worked out again when the timer runs.
    // (Deferred: Supabase calls must not run inside the auth callback.)
    const watch = () => {
      window.clearTimeout(expiry);
      if (!current) return;
      expiry = window.setTimeout(() => {
        if (current && sessionMsLeft(current) <= 0) void sb.auth.signOut({ scope: "local" });
        else watch();
      }, Math.max(0, sessionMsLeft(current)));
    };
    // Opening the app, tapping and typing count as using it; a page left open does not.
    // Timers can stop while a device sleeps, so the limit is checked here first.
    const onActive = () => {
      if (document.hidden || !current) return;
      if (sessionMsLeft(current) <= 0) { watch(); return; }
      void touchSession(current).then((longer) => { if (longer) watch(); });
    };
    const ACTIVE = ["visibilitychange", "pointerdown", "keydown"] as const;
    for (const name of ACTIVE) document.addEventListener(name, onActive);
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      let u = session?.user;
      current = u && event !== "PASSWORD_RECOVERY" ? { id: u.id, last_sign_in_at: u.last_sign_in_at } : null;
      watch();
      if (current && sessionMsLeft(current) <= 0) u = undefined;
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") window.setTimeout(onActive, 0);
      if (event === "INITIAL_SESSION" && u && !direct.current) setVisit("profile");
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
    return () => { window.clearTimeout(expiry); for (const name of ACTIVE) document.removeEventListener(name, onActive); data.subscription.unsubscribe(); };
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

  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(PAGE, user && !visit ? "dashboard" : "front"); } catch {}
  }, [ready, user, visit]);

  // Their front page shows the look saved in the account, which may have changed on another device.
  useEffect(() => {
    if (!user || !loaded || visit !== "profile") return;
    let alive = true;
    (async () => {
      const state = await loadState(user);
      if (!alive || !state) return;
      const saved = cleanDesign(state.design);
      setLook({ design: saved, owner: user.owner });
      if (!saved.hero || saved.hero === heroVersion) return;
      const src = await loadHero(user);
      if (alive && src) setLook({ hero: { v: saved.hero, src } });
    })().catch((err) => console.warn("[22] profile look failed:", err));
    return () => { alive = false; };
  }, [user, loaded, visit, heroVersion, setLook]);

  // "Done" on a notification while a front page is open: the dashboard opens and ticks it.
  useEffect(() => {
    if (!user || !visit) return;
    const onSw = (e: MessageEvent) => {
      if (typeof e.data?.done !== "string") return;
      history.replaceState(null, "", `/?done=${encodeURIComponent(e.data.done)}`);
      if (visit === "public") setLook({ design: mine.current });
      setVisit(null);
    };
    navigator.serviceWorker?.addEventListener("message", onSw);
    return () => navigator.serviceWorker?.removeEventListener("message", onSw);
  }, [user, visit, setLook]);

  const go = (to: Visit | null) => {
    if (visit !== "public") mine.current = design;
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
