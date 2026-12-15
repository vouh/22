"use client";

import { useEffect, useState } from "react";
import { configured, supabase } from "@/lib/supabase";
import type { User } from "@/lib/types";
import { AuthDialog } from "./AuthDialog";
import { Landing, type AuthMode } from "./Landing";
import { ToastProvider } from "./Toast";
import { Splash, YearApp } from "./YearApp";

export function Root() {
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  const [auth, setAuth] = useState<AuthMode | null>(null);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user;
      // Keep the same object while the account is unchanged, so token refreshes don't reload data.
      setUser((prev) => (u ? (prev?.id === u.id ? prev : { id: u.id, email: u.email ?? "" }) : null));
      if (event === "PASSWORD_RECOVERY") setAuth("recovery");
      else if (u && event === "SIGNED_IN") setAuth((m) => (m === "recovery" ? m : null));
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <ToastProvider>
      {!ready ? <Splash /> : user ? <YearApp key={user.id} user={user} /> : <Landing onAuth={setAuth} />}
      {ready && auth && <AuthDialog mode={auth} onMode={setAuth} onClose={() => setAuth(null)} />}
    </ToastProvider>
  );
}
