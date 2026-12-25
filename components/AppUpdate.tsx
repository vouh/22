"use client";

import { useState } from "react";
import { useYear } from "./YearContext";

/** Loads the newest version of the app. Designs live in the account, so updating never changes them. */
export function AppUpdate() {
  const { sync, toast } = useYear();
  const [busy, setBusy] = useState(false);

  async function check() {
    if (sync.startsWith("Saving")) { toast("Still saving. Try again in a second."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { build } = (await res.json()) as { build: string };
      await (await navigator.serviceWorker?.getRegistration())?.update();
      if (build !== process.env.BUILD) { location.reload(); return; }
      toast("You have the latest version.");
    } catch {
      toast("Couldn't check for updates. Check your connection.");
    }
    setBusy(false);
  }

  return (
    <section className="card space-y-4">
      <h3 className="eyebrow">App</h3>
      <button type="button" onClick={check} disabled={busy} className="btn btn-sm">{busy ? "Checking…" : "Check for updates"}</button>
    </section>
  );
}
