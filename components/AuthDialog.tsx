"use client";

import { useEffect, useRef, useState } from "react";
import { LIMITS } from "@/lib/limits";
import { emailSchema, nameSchema, otpSchema, PASSWORD_RULE, passwordSchema } from "@/lib/schemas";
import { authMessage, checkSignup, configured, sendCode, sendResetCode, signUp, startSignup, updatePassword, verifyCode, verifyResetCode } from "@/lib/supabase";
import { CloseIcon } from "./icons";
import type { AuthMode } from "./Landing";
import { useToast } from "./Toast";

const DEFAULT_CODE_LEN = 6;
const RESEND_WAIT = 30; // seconds before "Send a new code" unlocks

const COPY: Record<AuthMode, { title: string; hint?: string; button: string; busy: string }> = {
  signup: { title: "Create your account", button: "Send code", busy: "Sending…" },
  signin: { title: "Sign in", button: "Sign in", busy: "Signing in…" },
  forgot: { title: "Reset password", hint: "We'll email you a code to set a new one.", button: "Send code", busy: "Sending…" },
  reset: { title: "New password", button: "Save password", busy: "Saving…" },
  first: { title: "Choose your password", hint: "Replace the temporary password with one only you know.", button: "Save password", busy: "Saving…" },
  recovery: { title: "New password", button: "Save password", busy: "Saving…" },
};

export function AuthDialog({ mode, access, userEmail, onMode, onDone, onClose }: { mode: AuthMode; access: string; userEmail?: string; onMode: (m: AuthMode) => void; onDone: () => void; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState(userEmail ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [agreed, setAgreed] = useState(false); // to the terms, when signing up
  const [askTerms, setAskTerms] = useState(false); // shown after Create account, so the card stays short until then
  const [signupStep, setSignupStep] = useState<"email" | "details">("email");
  const [signupToken, setSignupToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeFor, setCodeFor] = useState(""); // email a sign-in code was sent to
  const [code, setCode] = useState("");
  const [CODE_LEN, setCodeLen] = useState(DEFAULT_CODE_LEN); // digits in the code Supabase actually sent
  const pending = useRef(""); // password, kept only to resend the code
  const [wait, setWait] = useState(mode === "reset" ? RESEND_WAIT : 0); // opened from Settings: a code was just sent
  const [codeFocus, setCodeFocus] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const agreeRef = useRef<HTMLInputElement>(null);
  const hasEmail = (mode === "signup" && signupStep === "email") || mode === "forgot" || (mode === "signin" && !access); // an access code already says who is signing in
  const hasPassword = mode !== "forgot";
  const needsConfirm = mode === "reset" || mode === "recovery" || mode === "first";
  const copy = COPY[mode];

  useEffect(() => {
    (codeFor || mode === "reset" ? codeRef : mode === "signup" && signupStep === "details" ? nameRef : hasEmail ? emailRef : pwRef).current?.focus();
  }, [hasEmail, mode, codeFor, signupStep]);

  useEffect(() => { if (askTerms) agreeRef.current?.focus(); }, [askTerms]);

  const switchMode = (m: AuthMode) => { setError(""); setCodeFor(""); setCode(""); setAskTerms(false); setAgreed(false); setSignupStep("email"); setSignupToken(""); pending.current = ""; onMode(m); };

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function verify(token: string) {
    if (!otpSchema.safeParse(token).success || token.length !== CODE_LEN) return setError(`Enter the ${CODE_LEN}-digit code from the email.`);
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") {
        const checked = await checkSignup(codeFor, token);
        setSignupToken(checked.token);
        setCodeFor("");
        setCode("");
        setSignupStep("details");
        setBusy(false);
        return;
      }
      await verifyCode(codeFor, token);
    }
    catch (err) { setError(authMessage(err)); setCode(""); setBusy(false); codeRef.current?.focus(); }
  }

  function typeCode(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, CODE_LEN);
    setCode(digits);
    if (error) setError("");
    if (digits.length === CODE_LEN && !busy) verify(digits);
  }

  async function resend() {
    setBusy(true);
    setError("");
    try {
      const sent = mode === "signup" ? await startSignup(codeFor) : await sendCode(access ? { access } : { email: codeFor }, pending.current);
      setCodeLen(sent.length); setCode(""); setWait(RESEND_WAIT); toast(`New code sent to ${codeFor}`); codeRef.current?.focus();
    }
    catch (err) { setError(authMessage(err)); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && mode !== "first") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mode, onClose]);

  async function resendReset() {
    setBusy(true);
    setError("");
    try { await sendResetCode(email.trim()); setCode(""); setWait(RESEND_WAIT); toast("New code sent."); codeRef.current?.focus(); }
    catch (err) { setError(authMessage(err)); }
    finally { setBusy(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim();
    if (mode === "signup" && signupStep === "email") {
      if (!emailSchema.safeParse(clean).success) return setError("Enter a valid email address.");
      setBusy(true);
      setError("");
      try {
        const sent = await startSignup(clean);
        setCodeLen(sent.length);
        setCode("");
        setWait(RESEND_WAIT);
        setCodeFor(clean.toLowerCase());
      } catch (err) { setError(authMessage(err)); }
      finally { setBusy(false); }
      return;
    }
    if (mode === "signup" && !nameSchema.safeParse(name).success) return setError("Enter your name, up to 40 characters.");
    if (hasEmail && !emailSchema.safeParse(clean).success) return setError("Enter a valid email address.");
    if (mode === "reset" && !otpSchema.safeParse(code).success) return setError("Enter the code from the email.");
    if (hasPassword && !password) return setError("Enter your password.");
    if (hasPassword && password.length > LIMITS.passwordMax) return setError(PASSWORD_RULE);
    if ((mode === "signup" || needsConfirm) && !passwordSchema.safeParse(password).success) return setError(PASSWORD_RULE);
    if (mode === "signup" && !agreed) {
      if (!askTerms) { setAskTerms(true); setError(""); return; }
      agreeRef.current?.focus();
      return setError("Tick the box to accept the Terms of Use and Privacy Policy.");
    }
    if (needsConfirm && password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") {
        await signUp({ name: name.trim(), email: clean.toLowerCase(), password, accepted: agreed, token: signupToken });
        toast("Account created.");
        onDone();
        return;
      }
      if (mode === "signin") { const sent = await sendCode(access ? { access } : { email: clean }, password); setCodeLen(sent.length); pending.current = password; setCode(""); setWait(RESEND_WAIT); setCodeFor(sent.email); }
      else if (mode === "forgot") { await sendResetCode(clean); switchMode("reset"); setPassword(""); setWait(RESEND_WAIT); }
      // Once the code is accepted Root switches to "recovery", so a rejected password can be retried without it.
      else if (mode === "reset") { await verifyResetCode(clean, code); await updatePassword(password); toast("Password updated. You're in."); onDone(); }
      else if (mode === "recovery" || mode === "first") { await updatePassword(password); toast("Password updated. You're in."); onDone(); }
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
      if (mode === "signin") setPassword("");
    }
  }

  if (codeFor) return (
    <section
      className="auth-sheet fixed inset-0 z-40 grid place-items-center p-4 bg-black/80"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <form onSubmit={(e) => { e.preventDefault(); verify(code); }} className="card-dark otp-card relative w-full max-w-[22rem] shadow-2xl shadow-black/40 !px-6 !pt-7 !pb-5" noValidate>
        <button type="button" onClick={onClose} className="tap absolute right-3 top-3 max-sm:right-1 max-sm:top-1 p-1 rounded-lg text-muted/60 hover:text-muted hover:bg-white/10" aria-label="Close">
          <CloseIcon className="w-4 h-4" />
        </button>
        <div className="flex flex-col items-center text-center">
          <div className="otp-badge" aria-hidden>
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" />
            </svg>
          </div>
          <p className="text-sm text-muted/75 mt-4 leading-relaxed">
            We sent a {CODE_LEN}-digit code to<br /><span className="font-semibold text-cream break-all">{codeFor}</span>
          </p>
        </div>

        <label className="otp-row mt-6" style={{ "--otp-len": CODE_LEN, gap: CODE_LEN > 6 ? ".35rem" : undefined } as React.CSSProperties} onClick={() => codeRef.current?.focus()}>
          <input
            ref={codeRef} className="otp-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d*"
            aria-label={`${CODE_LEN}-digit sign-in code`} maxLength={CODE_LEN} value={code} disabled={busy}
            onChange={(e) => typeCode(e.target.value)} onFocus={() => setCodeFocus(true)} onBlur={() => setCodeFocus(false)}
          />
          {Array.from({ length: CODE_LEN }, (_, i) => (
            <span
              key={i} aria-hidden
              className={`otp-box${code[i] ? " filled" : ""}${codeFocus && i === Math.min(code.length, CODE_LEN - 1) ? " active" : ""}${error ? " bad" : ""}`}
            >
              {code[i] ?? ""}
            </span>
          ))}
        </label>

        {error && <p className="mt-3 text-xs font-semibold text-red-400 bg-red-500/10 rounded-lg px-3 py-2 text-center" role="alert">{error}</p>}
        <button className="btn w-full mt-5 py-2.5" disabled={busy || code.length !== CODE_LEN}>{busy ? "Checking…" : mode === "signup" ? "Verify email" : "Verify & sign in"}</button>

        <p className="mt-4 text-center text-xs text-muted/70">
          Didn&apos;t get it?{" "}
          {wait > 0
            ? <span className="tabular-nums">Resend in {wait}s</span>
            : <button type="button" onClick={resend} disabled={busy} className="quiet-link !text-xs">Send a new code</button>}
        </p>
        <div className="mt-4 pt-4 border-t border-white/10 text-center">
          <button type="button" onClick={() => { if (mode === "signup") { setCodeFor(""); setCode(""); setError(""); } else switchMode("signin"); }} className="text-xs font-semibold text-muted/70 hover:text-flame">← Back</button>
        </div>
      </form>
    </section>
  );

  return (
    <section
      className="auth-sheet fixed inset-0 z-40 grid place-items-center p-4 bg-black/80"
      onClick={(e) => { if (e.target === e.currentTarget && mode !== "first") onClose(); }}
    >
      <form onSubmit={submit} className="relative w-full max-w-[20rem] bg-panel border border-white/10 rounded-2xl shadow-2xl shadow-black/40 px-6 pt-5 pb-5" noValidate>
        {mode !== "first" && <button type="button" onClick={onClose} className="tap absolute right-3 top-3 max-sm:right-1 max-sm:top-1 p-1 rounded-lg text-muted/60 hover:text-muted hover:bg-white/10" aria-label="Close">
          <CloseIcon className="w-4 h-4" />
        </button>}
        <div className="flex flex-col items-center text-center">
          <h1 className="text-lg font-bold tracking-tight">{mode === "signup" && signupStep === "details" ? "Your details" : copy.title}</h1>
          {copy.hint && <p className="text-xs text-muted/70 mt-1">{copy.hint}</p>}
          {mode === "signup" && signupStep === "email" && <p className="text-xs text-muted/70 mt-1">We&apos;ll send a code to confirm this email.</p>}
          {mode === "signup" && signupStep === "details" && <p className="text-xs text-muted/70 mt-1 break-all">{email.trim().toLowerCase()}</p>}
          {mode === "reset" && (
            <p className="text-xs text-muted/70 mt-1">
              We sent a code to{" "}<span className="font-semibold text-cream break-all">{email.trim()}</span>
            </p>
          )}
        </div>

        {!configured && (
          <p className="mt-4 rounded-lg bg-gold/10 px-3 py-2 text-xs text-muted text-center">Supabase keys missing in <code>.env.local</code>.</p>
        )}

        <div className="mt-5 space-y-2.5">
          {mode === "signup" && signupStep === "details" && (
            <input ref={nameRef} className="input" autoComplete="given-name" maxLength={40} autoCapitalize="words" enterKeyHint="next" aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          )}
          {/* Tells password managers which account a new password belongs to. */}
          {!hasEmail && hasPassword && email && <input type="email" autoComplete="username" value={email.trim().toLowerCase()} readOnly hidden />}
          {hasEmail && (
            <input ref={emailRef} className="input" type="email" autoComplete="email" maxLength={LIMITS.email} enterKeyHint={hasPassword ? "next" : "send"} aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
          {mode === "reset" && (
            <input
              ref={codeRef} className="input" inputMode="numeric" autoComplete="one-time-code" aria-label="Code from the email" placeholder="Code from the email"
              maxLength={12} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
            />
          )}
          {hasPassword && !(mode === "signup" && signupStep === "email") && (
            <div className="relative">
              <input
                ref={pwRef} className="input pr-14" type={showPw ? "text" : "password"} aria-label={needsConfirm ? "New password" : "Password"}
                placeholder={needsConfirm ? "New password" : "Password"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"} maxLength={LIMITS.passwordMax} value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted/70 hover:text-muted">
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          )}
          {(needsConfirm || (mode === "signup" && signupStep === "details")) && <p className="text-xs text-muted/70">{PASSWORD_RULE}</p>}
          {needsConfirm && (
            <input className="input" type={showPw ? "text" : "password"} autoComplete="new-password" maxLength={LIMITS.passwordMax} aria-label="Confirm password" placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          )}
        </div>

        {mode === "signin" && (
          <div className="mt-2 text-right">
            <button type="button" onClick={() => switchMode("forgot")} className="text-xs text-muted/70 hover:text-flame">Forgot password?</button>
          </div>
        )}

        {mode === "signup" && askTerms && (
          <label className="auth-legal">
            <input ref={agreeRef} type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(""); }} />
            <span>I accept the <a href="/terms" target="_blank">Terms of Use</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</span>
          </label>
        )}

        {error && <p className="mt-3 text-xs font-semibold text-red-400 bg-red-500/10 rounded-lg px-3 py-2" role="alert">{error}</p>}

        <button className="btn w-full mt-4 py-2.5" disabled={busy}>{busy ? (mode === "signup" && signupStep === "details" ? "Creating…" : copy.busy) : mode === "signup" && signupStep === "details" ? "Create account" : copy.button}</button>

        {mode === "reset" && (
          <p className="mt-4 text-center text-xs text-muted/70">
            Didn&apos;t get it?{" "}
            {wait > 0
              ? <span className="tabular-nums">Resend in {wait}s</span>
              : <button type="button" onClick={resendReset} disabled={busy} className="quiet-link !text-xs">Send a new code</button>}
          </p>
        )}
        {(mode === "signup" || (mode === "signin" && !access)) && (
          <p className="mt-4 text-center text-xs text-muted/70">
            {mode === "signup" ? "Already have an account? " : "New here? "}
            <button type="button" onClick={() => switchMode(mode === "signup" ? "signin" : "signup")} className="font-semibold text-flame hover:text-muted">{mode === "signup" ? "Sign in" : "Create an account"}</button>
          </p>
        )}
        {mode === "signup" && signupStep === "details" && (
          <p className="mt-2 text-center text-xs text-muted/70">
            <button type="button" onClick={() => { setSignupStep("email"); setSignupToken(""); setAskTerms(false); setAgreed(false); setError(""); }} className="font-semibold text-flame hover:text-muted">Use a different email</button>
          </p>
        )}
        {mode === "first" && (
          <p className="mt-4 text-center text-xs text-muted/70">
            <button type="button" onClick={onClose} className="font-semibold text-flame hover:text-muted">Sign out</button>
          </p>
        )}
        {(mode === "forgot" || mode === "reset") && !userEmail && (
          <p className="mt-4 text-center text-xs text-muted/70">
            <button type="button" onClick={() => switchMode("signin")} className="font-semibold text-flame hover:text-muted">← Back to sign in</button>
          </p>
        )}
      </form>
    </section>
  );
}
