"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { authMessage, configured, resetPassword, signIn, signUp, updatePassword } from "@/lib/supabase";
import logo from "@/public/brand/logo.png";
import { CloseIcon } from "./icons";
import type { AuthMode } from "./Landing";
import { useToast } from "./Toast";

const COPY: Record<AuthMode, { title: string; button: string; busy: string }> = {
  signin: { title: "Sign in to", button: "Sign in", busy: "Signing in…" },
  signup: { title: "Join", button: "Create account", busy: "Creating account…" },
  recovery: { title: "New password for", button: "Save new password", busy: "Saving…" },
};

export function AuthDialog({ mode, onMode, onClose }: { mode: AuthMode; onMode: (m: AuthMode) => void; onClose: () => void }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const needsConfirm = mode !== "signin";
  const copy = COPY[mode];

  useEffect(() => {
    (mode === "recovery" ? pwRef : emailRef).current?.focus();
  }, [mode]);

  const switchMode = (m: AuthMode) => { setError(""); onMode(m); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim();
    if ((mode !== "recovery" && !clean) || !password) return setError(mode === "recovery" ? "Enter a new password." : "Enter your email and password.");
    if (needsConfirm) {
      if (password.length < 6) return setError("Use at least 6 characters for your password.");
      if (password !== confirm) return setError("The two passwords don't match.");
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "signin") await signIn(clean, password);
      else if (mode === "recovery") { await updatePassword(password); toast("Password updated. You're in."); onClose(); }
      else if (await signUp(clean, password)) { toast(`Almost there — confirm the link we sent to ${clean}, then sign in.`); switchMode("signin"); }
      else toast("Welcome to 22. Let's make it the million year. 💚");
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
      setPassword("");
      setConfirm("");
    }
  }

  async function forgot() {
    const clean = email.trim();
    if (!clean) return setError("Type your email above first, then tap “Forgot password?”.");
    try {
      await resetPassword(clean);
      setError("");
      toast(`If that account exists, a reset link is on its way to ${clean}.`);
    } catch (err) {
      setError(authMessage(err));
    }
  }

  return (
    <section
      className="fixed inset-0 z-40 grid place-items-center p-4 bg-black/70 backdrop-blur-md"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <form onSubmit={submit} className="relative w-full max-w-sm bg-panel border border-white/10 rounded-3xl shadow-2xl shadow-black/40 p-7" noValidate>
        <button type="button" onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-lg text-muted hover:bg-white/10" aria-label="Close">
          <CloseIcon className="w-5 h-5" />
        </button>
        <div className="flex flex-col items-center text-center">
          <Image src={logo} alt="22" className="brand-logo w-36 h-auto" priority />
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{copy.title} <span className="text-sun">22</span></h1>
          <p className="text-sm text-muted/70 mt-1">The year of the first million.</p>
        </div>

        {!configured && (
          <div className="mt-5 rounded-xl bg-gold/10 p-3 text-sm text-muted text-center">
            <b>Setup needed</b> · add your Supabase URL and key to <code>.env.local</code>.
          </div>
        )}

        <div className="mt-6 space-y-3">
          {mode !== "recovery" && (
            <label className="field"><span>Email</span>
              <input ref={emailRef} className="input" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          )}
          <label className="field"><span>{mode === "recovery" ? "New password" : "Password"}</span>
            <div className="relative">
              <input
                ref={pwRef} className="input pr-16" type={showPw ? "text" : "password"} required placeholder="••••••••"
                autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          </label>
          {needsConfirm && (
            <label className="field"><span>Confirm password</span>
              <input className="input" type="password" autoComplete="new-password" placeholder="••••••••" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
          )}
        </div>

        {error && <p className="mt-3 text-sm font-semibold text-red-400 bg-red-500/10 rounded-xl px-3 py-2" role="alert">{error}</p>}

        <button className="btn w-full mt-5 py-3" disabled={busy}>{busy ? copy.busy : copy.button}</button>
        {mode === "signin" && (
          <button type="button" onClick={forgot} className="w-full mt-3 text-sm font-semibold text-muted hover:text-flame">Forgot password?</button>
        )}
        {mode !== "recovery" && (
          <p className="mt-4 pt-4 border-t border-cream/10 text-center text-sm text-muted/80">
            {mode === "signup" ? "Already have an account? " : "New here? "}
            <button type="button" onClick={() => switchMode(mode === "signup" ? "signin" : "signup")} className="font-bold text-flame hover:text-muted">
              {mode === "signup" ? "Sign in" : "Create an account"}
            </button>
          </p>
        )}
      </form>
    </section>
  );
}
