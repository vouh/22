"use client";

import { useEffect, useRef, useState } from "react";

const EVERY = 5 * 60 * 1000; // at most one check in this time

/** Offers the newest version when someone comes back to an app that was left open. It never reloads by itself. */
export function UpdatePrompt() {
  const [ready, setReady] = useState("");
  const [busy, setBusy] = useState(false);
  const closed = useRef(""); // the version whose message was closed

  useEffect(() => {
    let last = Date.now(); // a page that just loaded is already the newest
    const check = async () => {
      if (document.hidden || !navigator.onLine || Date.now() - last < EVERY) return;
      last = Date.now();
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        setReady(build && build !== process.env.BUILD && build !== closed.current ? build : "");
      } catch {} // offline: the next visit checks again
    };
    const timer = window.setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, []);

  function update() {
    setBusy(true);
    window.setTimeout(() => location.reload(), 1500); // lets a change made just now finish saving
  }

  if (!ready) return null;
  return (
    <aside className="update-prompt" role="status">
      <span>New version ready</span>
      <button type="button" className="btn btn-sm" disabled={busy} onClick={update}>{busy ? "Updating…" : "Update"}</button>
      <button type="button" className="tap p-1 text-xl leading-none" onClick={() => { closed.current = ready; setReady(""); }} aria-label="Close">×</button>
    </aside>
  );
}
