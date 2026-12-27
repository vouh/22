"use client";

import { useState } from "react";
import { authMessage, newAccessCode } from "@/lib/supabase";
import { EyeIcon, EyeOffIcon } from "./icons";
import { useLook } from "./Theme";
import { useYear } from "./YearContext";

const HIDDEN = "••••";

/** Small badge with the person's own code, hidden until it is tapped. */
export function AccessBadge() {
  const { code } = useLook();
  const [shown, setShown] = useState(false);
  if (!code) return null;
  const Icon = shown ? EyeOffIcon : EyeIcon;
  return (
    <button type="button" onClick={() => setShown(!shown)} className="access-badge" aria-label={shown ? `Access code ${code.split("").join(" ")}. Hide it` : "Show access code"}>
      Code <b>{shown ? code : HIDDEN}</b><Icon className="w-4 h-4" />
    </button>
  );
}

export function AccessSettings() {
  const { code, setLook } = useLook();
  const { openModal, toast } = useYear();
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);

  const change = () => openModal({
    title: "New access code",
    body: <p>Your old code stops working straight away. Your other devices will ask for the new one next time you sign in there.</p>,
    okLabel: "Generate new code",
    submit: () => {
      setBusy(true);
      newAccessCode().then((next) => { setLook({ code: next }); setShown(true); toast("Your new code is ready."); }, (err) => toast(authMessage(err))).finally(() => setBusy(false));
    },
  });

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="eyebrow">Access code</h3>
        <p className="text-sm text-muted/60 mt-1">Opens the app in your design on any device. You still sign in with your password.</p>
      </div>
      <div className="flex items-center gap-4">
        <p className="font-serif lining-nums text-3xl tracking-[.25em]" aria-label={shown ? undefined : "Hidden"}>{shown && code ? code : HIDDEN}</p>
        <button type="button" onClick={() => setShown(!shown)} disabled={!code} className="btn-ghost btn-sm" aria-label={shown ? "Hide access code" : "Show access code"}>{shown ? "Hide" : "Show"}</button>
      </div>
      <button type="button" onClick={change} disabled={busy} className="btn btn-sm">{busy ? "Working…" : "Generate new code"}</button>
    </section>
  );
}
