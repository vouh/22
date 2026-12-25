"use client";

import { useState } from "react";
import { authMessage, newAccessCode } from "@/lib/supabase";
import { useLook } from "./Theme";
import { useYear } from "./YearContext";

/** Small badge that shows the code when tapped. */
export function AccessBadge() {
  const { code } = useLook();
  const [shown, setShown] = useState(false);
  if (!code) return null;
  return (
    <button type="button" onClick={() => setShown(!shown)} className="access-badge" aria-pressed={shown} aria-label={shown ? `Access code ${code.split("").join(" ")}. Hide` : "Show access code"}>
      Code <b>{shown ? code : "••••"}</b>
    </button>
  );
}

export function AccessSettings() {
  const { code, setLook } = useLook();
  const { openModal, toast } = useYear();
  const [busy, setBusy] = useState(false);

  const change = () => openModal({
    title: "New access code",
    body: <p>Your old code stops working straight away. Your other devices will ask for the new one next time you sign in there.</p>,
    okLabel: "Generate new code",
    submit: () => {
      setBusy(true);
      newAccessCode().then((next) => { setLook({ code: next }); toast(`Your new code is ${next}.`); }, (err) => toast(authMessage(err))).finally(() => setBusy(false));
    },
  });

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="eyebrow">Access code</h3>
        <p className="text-sm text-muted/60 mt-1">Opens the app in your design on any device. You still sign in with your password.</p>
      </div>
      <p className="font-serif lining-nums text-3xl tracking-[.25em]">{code || "····"}</p>
      <button type="button" onClick={change} disabled={busy} className="btn btn-sm">{busy ? "Working…" : "Generate new code"}</button>
    </section>
  );
}
