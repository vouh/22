"use client";

import { STAR } from "./Brand";
import { useEffect, useRef, useState } from "react";

type InstallChoiceEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
declare global { interface Window { installEvent?: Event } }

const SNOOZE_KEY = "22.install-prompt-snooze-until";
const SNOOZE = 3 * 60 * 60 * 1000;
const DELAY = 2000; // lets the page show first

/** Milliseconds until it may show again. Never longer than the snooze, whatever an older version saved. */
const waitLeft = () => {
  try { return Math.min(SNOOZE, Math.max(0, Number(localStorage.getItem(SNOOZE_KEY) || 0) - Date.now())); } catch { return 0; }
};

/** Offers to install the app, in the colours on screen. Browsers only announce this while the app isn't installed. */
export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  const deferred = useRef<InstallChoiceEvent | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const later = useRef(() => {});

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    let possible = isIos;

    const offer = () => {
      window.clearTimeout(timer.current);
      if (possible) timer.current = window.setTimeout(() => { setIos(isIos); setVisible(true); }, Math.max(DELAY, waitLeft()));
    };
    later.current = offer;
    const ready = (e: Event) => { e.preventDefault(); deferred.current = e as InstallChoiceEvent; possible = true; offer(); };
    const installed = () => { deferred.current = null; possible = false; window.clearTimeout(timer.current); setVisible(false); };
    // Timers stop while a phone sleeps, so look again when the page is back on screen.
    const back = () => { if (document.visibilityState === "visible") offer(); };

    if (window.installEvent) ready(window.installEvent); // announced before this code loaded (app/layout.tsx)
    else offer();
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  function snooze() {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE)); } catch {}
    setVisible(false);
    setHelp(false);
    later.current();
  }

  async function install() {
    const event = deferred.current;
    if (!event) { setHelp(true); return; }
    deferred.current = null; // a browser lets each one be used once
    window.installEvent = undefined;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") setVisible(false);
      else snooze();
    } catch {
      setHelp(true);
    }
  }

  if (!visible) return null;
  return (
    <aside className="install-prompt" role="dialog" aria-labelledby="install-title" aria-describedby="install-description">
      <button type="button" className="install-close" onClick={snooze} aria-label="Close">×</button>
      <div className="install-mark" aria-hidden="true"><svg viewBox="0 -5 100 100" width="28" height="28" fill="currentColor"><path d={STAR} /></svg></div>
      <div className="install-copy">
        <h2 id="install-title">Install Mustar Plan</h2>
        <p id="install-description">Keep your goals and daily plan one tap away.</p>
        {help && <p className="install-help" role="status">Tap your browser’s Share or menu button, then choose <b>Add to Home Screen</b> or <b>Install app</b>.</p>}
        <button type="button" className="btn btn-sm mt-3" onClick={() => void install()}>{ios ? "How to install" : "Install app"}</button>
      </div>
    </aside>
  );
}
