"use client";

import { useEffect, useRef, useState } from "react";
import { LIMITS } from "@/lib/limits";
import { emailSchema } from "@/lib/schemas";
import { authMessage, openAccess, sendAccessCode } from "@/lib/supabase";
import { Brand } from "./Brand";
import { SiteFooter } from "./SiteFooter";
import { useLook } from "./Theme";

const LEN = 4;

/** Opens someone's own front page with their access code. */
export function AccessGate({ onBack, onEmail }: { onBack: () => void; onEmail: () => void }) {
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
    <main className="gate min-h-dvh grid grid-rows-[1fr_auto] place-items-center pt-10">
      <div className="w-full max-w-[24rem] px-4 pb-8 text-center">
        <Brand mark="text-3xl" />
        {forgot ? (
          <form
            className="mt-6 space-y-3" noValidate
            onSubmit={(e) => { e.preventDefault(); if (!emailSchema.safeParse(email).success) { setError("Enter a valid email address."); return; } void run(async () => { await sendAccessCode(email); setSentTo(email.trim()); setForgot(false); }); }}
          >
            <h1 className="font-serif text-2xl">Forgot your code?</h1>
            <p className="text-sm text-muted/70">Enter your email and we&apos;ll send it to you.</p>
            <input ref={input} className="input" type="email" autoComplete="email" maxLength={LIMITS.email} aria-label="Email" placeholder="Email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} />
            {error && <p className="text-sm font-semibold text-red-400" role="alert">{error}</p>}
            <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send my code"}</button>
            <button type="button" className="quiet-link" onClick={() => { setForgot(false); setError(""); }}>← Back</button>
          </form>
        ) : (
          <div className="mt-6">
            <h1 className="font-serif text-2xl">Enter your access code</h1>
            {sentTo && <p className="text-sm text-muted/70 mt-2" role="status">We sent your access code to <span className="font-semibold text-cream break-all">{sentTo}</span></p>}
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
              <button type="button" className="btn-ghost w-full" onClick={onEmail}>First time here? Sign in with email</button>
              <button type="button" className="quiet-link mt-5" onClick={onBack}>← Back</button>
            </div>
          </div>
        )}
      </div>
      <SiteFooter newTab />
    </main>
  );
}
