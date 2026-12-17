"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { authMessage, configured, resetPassword, signIn, updatePassword } from "@/lib/supabase";
import logo from "@/public/brand/logo.png";
import { CloseIcon } from "./icons";
import type { AuthMode } from "./Landing";
import { useToast } from "./Toast";

const COPY: Record<AuthMode, { title: string; hint?: string; button: string; busy: string }> = {
  signin: { title: "Sign in", button: "Sign in", busy: "Signing in…" },
  forgot: { title: "Reset password", hint: "We'll email you a link to set a new one.", button: "Send reset link", busy: "Sending…" },
  recovery: { title: "New password", button: "Save password", busy: "Saving…" },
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
  const hasEmail = mode !== "recovery";
  const hasPassword = mode !== "forgot";
  const needsConfirm = mode === "recovery";
  const copy = COPY[mode];

  useEffect(() => {
    (hasEmail ? emailRef : pwRef).current?.focus();
  }, [hasEmail, mode]);

  const switchMode = (m: AuthMode) => { setError(""); onMode(m); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim();
    if (hasEmail && !clean) return setError("Enter your email.");
    if (hasPassword && !password) return setError("Enter your password.");
    if (needsConfirm) {
      if (password.length < 6) return setError("Use at least 6 characters for your password.");
      if (password !== confirm) return setError("The two passwords don't match.");
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "signin") await signIn(clean, password);
      else if (mode === "forgot") { await resetPassword(clean); toast(`If that account exists, a reset link is on its way to ${clean}.`); switchMode("signin"); }
      else if (mode === "recovery") { await updatePassword(password); toast("Password updated. You're in."); onClose(); }
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
      setPassword("");
      setConfirm("");
    }
  }

  return (
    <section
      className="fixed inset-0 z-40 grid place-items-center p-4 bg-black/70 backdrop-blur-md"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <form onSubmit={submit} className="relative w-full max-w-[20rem] bg-panel border border-white/10 rounded-2xl shadow-2xl shadow-black/40 px-6 pt-6 pb-5" noValidate>
        <button type="button" onClick={onClose} className="absolute right-3 top-3 p-1 rounded-lg text-muted/60 hover:text-muted hover:bg-white/10" aria-label="Close">
          <CloseIcon className="w-4 h-4" />
        </button>
        <div className="flex flex-col items-center text-center">
          <Image src={logo} alt="22" className="brand-logo w-16 h-auto" priority />
          <h1 className="mt-3 text-lg font-bold tracking-tight">{copy.title}</h1>
          {copy.hint && <p className="text-xs text-muted/70 mt-1">{copy.hint}</p>}
        </div>

        {!configured && (
          <p className="mt-4 rounded-lg bg-gold/10 px-3 py-2 text-xs text-muted text-center">Supabase keys missing in <code>.env.local</code>.</p>
        )}

        <div className="mt-5 space-y-2.5">
          {hasEmail && (
            <input ref={emailRef} className="input" type="email" autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
          {hasPassword && (
            <div className="relative">
              <input
                ref={pwRef} className="input pr-14" type={showPw ? "text" : "password"} aria-label={mode === "recovery" ? "New password" : "Password"}
                placeholder={mode === "recovery" ? "New password" : "Password"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted/70 hover:text-muted">
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          )}
          {needsConfirm && (
            <input className="input" type="password" autoComplete="new-password" aria-label="Confirm password" placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          )}
        </div>

        {mode === "signin" && (
          <div className="mt-2 text-right">
            <button type="button" onClick={() => switchMode("forgot")} className="text-xs text-muted/70 hover:text-flame">Forgot password?</button>
          </div>
        )}

        {error && <p className="mt-3 text-xs font-semibold text-red-400 bg-red-500/10 rounded-lg px-3 py-2" role="alert">{error}</p>}

        <button className="btn w-full mt-4 py-2.5" disabled={busy}>{busy ? copy.busy : copy.button}</button>

        {mode !== "recovery" && (
          <p className="mt-4 text-center text-xs text-muted/70">
            <button type="button" onClick={() => switchMode("signin")} className="font-semibold text-flame hover:text-muted">← Back to sign in</button>
          </p>
        )}
      </form>
    </section>
  );
}
