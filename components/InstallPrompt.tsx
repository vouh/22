"use client";

import { STAR } from "./Brand";
import { useEffect, useRef, useState } from "react";

type InstallChoiceEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const SNOOZE_KEY = "22.install-prompt-snooze-until";
const INSTALLED_KEY = "22.installed";
const SIX_HOURS = 6 * 60 * 60 * 1000;

export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  const deferred = useRef<InstallChoiceEvent | null>(null);
  const reappearTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    if (standalone || localStorage.getItem(INSTALLED_KEY) === "true") return;

    const isIosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const iosTimer = window.setTimeout(() => {
      if (isIosDevice) {
        setIos(true);
        const until = Number(localStorage.getItem(SNOOZE_KEY) || 0);
        const wait = Math.max(0, until - Date.now());
        reappearTimer.current = window.setTimeout(() => setVisible(true), wait);
      }
    }, 0);

    const onBeforeInstall = (raw: Event) => {
      raw.preventDefault();
      deferred.current = raw as InstallChoiceEvent;
      const until = Number(localStorage.getItem(SNOOZE_KEY) || 0);
      const wait = Math.max(0, until - Date.now());
      reappearTimer.current = window.setTimeout(() => setVisible(true), wait);
    };
    const onInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, "true");
      localStorage.removeItem(SNOOZE_KEY);
      deferred.current = null;
      setVisible(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.clearTimeout(iosTimer);
      if (reappearTimer.current !== undefined) window.clearTimeout(reappearTimer.current);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function snooze() {
    const until = Date.now() + SIX_HOURS;
    localStorage.setItem(SNOOZE_KEY, String(until));
    setVisible(false);
    setHelp(false);
    if (reappearTimer.current !== undefined) window.clearTimeout(reappearTimer.current);
    reappearTimer.current = window.setTimeout(() => setVisible(true), SIX_HOURS);
  }

  async function install() {
    if (!deferred.current) { setHelp(true); return; }
    try {
      const promptEvent = deferred.current;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferred.current = null;
      if (choice.outcome === "accepted") {
        localStorage.setItem(INSTALLED_KEY, "true");
        localStorage.removeItem(SNOOZE_KEY);
        setVisible(false);
      } else snooze();
    } catch {
      setHelp(true);
    }
  }

  if (!visible) return null;
  return (
    <aside className="install-prompt" role="dialog" aria-labelledby="install-title" aria-describedby="install-description">
      <button type="button" className="install-close" onClick={snooze} aria-label="Remind me in six hours">×</button>
      <div className="install-mark" aria-hidden="true"><svg viewBox="0 -5 100 100" width="28" height="28" fill="currentColor"><path d={STAR} /></svg></div>
      <div className="install-copy">
        <h2 id="install-title">Install Mustar Plan</h2>
        <p id="install-description">Keep your goals and daily plan one tap away.</p>
        {help && <p className="install-help">Tap your browser’s Share or menu button, then choose <b>Add to Home Screen</b> or <b>Install app</b>.</p>}
        <button type="button" className="btn btn-sm mt-3" onClick={() => void install()}>{ios ? "How to install" : "Install app"}</button>
      </div>
    </aside>
  );
}
