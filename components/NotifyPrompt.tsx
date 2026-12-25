"use client";

import { useState } from "react";
import { notifPermission } from "@/lib/notify";
import { pushTurnedOff } from "@/lib/push-client";
import { Modal } from "./Modal";
import { useYear } from "./YearContext";

const LATER = "22.notify-ask-after";
const WAIT = 3 * 24 * 60 * 60 * 1000; // people sign in often, so "Not now" lasts a few days

const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** "ask" when this device can still be asked, "install" on an iPhone that needs the app on its Home Screen first. */
function need(): "ask" | "install" | "" {
  try { if (Number(localStorage.getItem(LATER) || 0) > Date.now()) return ""; } catch {}
  const permission = notifPermission();
  if (permission === "default" && !pushTurnedOff()) return "ask";
  return permission === "unsupported" && isIos() ? "install" : "";
}

/** After signing in, offers to turn on notifications. Browsers only show their own question after a tap. */
export function NotifyPrompt() {
  const { askPermission } = useYear();
  const [show, setShow] = useState(need);
  if (!show) return null;
  const close = () => {
    try { localStorage.setItem(LATER, String(Date.now() + WAIT)); } catch {}
    setShow("");
  };
  return (
    <Modal
      onClose={close}
      spec={show === "ask" ? {
        title: "Get your reminders on this device",
        body: <p>We&apos;ll remind you about your habits and plans, even when the app is closed. Tap <b>Turn on</b>, then <b>Allow</b>.</p>,
        okLabel: "Turn on", cancelLabel: "Not now",
        submit: () => { void askPermission(true); },
      } : {
        title: "Get reminders on your iPhone or iPad",
        body: <p>Tap the Share button, choose <b>Add to Home Screen</b>, then open Mustar Plan from there and sign in. We&apos;ll ask you to turn on notifications.</p>,
        okLabel: "Got it", cancelLabel: "Not now",
        submit: () => {},
      }}
    />
  );
}
