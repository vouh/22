"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { authMessage, openAccess, sendAccessCode } from "@/lib/supabase";
import logo from "@/public/brand/logo.png";
import { useLook } from "./Theme";

const LEN = 4;

/** The opening page on a device that doesn't know whose app this is yet. */
export function AccessGate({ onFirstTime }: { onFirstTime: () => void }) {
  const { setLook } = useLook();
  const [forgot, setForgot] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!busy) input.current?.focus(); }, [busy, forgot]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError(authMessage(err)); setCode(""); }
    setBusy(false);
  }

  function type(value: string) {
    const next = value.replace(/\D/g, "").slice(0, LEN);
    setCode(next);
    setError("");
    if (next.length === LEN && !busy) void run(async () => {
      const { design, image, owner } = await openAccess(next, "");
      setLook({ code: next, owner, design, hero: { v: image ? design.hero : "", src: image } });
    });
  }

  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <div className="w-full max-w-[22rem] text-center">
        <Image src={logo} alt="22" className="brand-logo w-28 h-auto mx-auto" priority />
        {forgot ? (
          <form
            className="mt-6 space-y-3" noValidate
            onSubmit={(e) => { e.preventDefault(); void run(async () => { await sendAccessCode(email); setSentTo(email.trim()); setForgot(false); }); }}
          >
            <h1 className="font-serif text-2xl">Forgot your code?</h1>
            <p className="text-sm text-muted/70">Enter your email and we&apos;ll send it to you.</p>
            <input ref={input} className="input" type="email" autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} />
            {error && <p className="text-sm font-semibold text-red-400" role="alert">{error}</p>}
            <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send my code"}</button>
            <button type="button" className="quiet-link" onClick={() => { setForgot(false); setError(""); }}>← Back</button>
          </form>
        ) : (
          <div className="mt-6">
            <h1 className="font-serif text-2xl">Enter your access code</h1>
            {sentTo && <p className="text-sm text-muted/70 mt-2" role="status">If {sentTo} has an account, we&apos;ve sent the code.</p>}
            <label className="otp-row mt-6 max-w-[17rem] mx-auto" style={{ "--otp-len": LEN } as React.CSSProperties}>
              <input
                ref={input} className="otp-input" autoComplete="off" inputMode="numeric" pattern="\d*" aria-label="4-number access code"
                maxLength={LEN} value={code} disabled={busy} onChange={(e) => type(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
              />
              {Array.from({ length: LEN }, (_, i) => (
                <span key={i} aria-hidden className={`otp-box${code[i] ? " filled" : ""}${focus && i === Math.min(code.length, LEN - 1) ? " active" : ""}${error ? " bad" : ""}`}>{code[i] ?? ""}</span>
              ))}
            </label>
            {error && <p className="text-sm font-semibold text-red-400 mt-4" role="alert">{error}</p>}
            {busy && <p className="text-sm text-muted/70 mt-4" role="status">Opening…</p>}
            <button type="button" className="quiet-link mt-6" onClick={() => { setForgot(true); setError(""); setSentTo(""); }}>Forgot code?</button>
            <div className="mt-8 pt-6 border-t border-[var(--line)]">
              <button type="button" className="btn-ghost w-full" onClick={onFirstTime}>First time here? Sign in with email</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
