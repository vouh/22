"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const ToastContext = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const [shown, setShown] = useState(false);
  const timer = useRef<number>(undefined);
  const box = useRef<HTMLDivElement>(null);

  const toast = useCallback((text: string) => {
    setMsg(text);
    setShown(true);
    // A popover joins the top layer, so messages show above an open dialog too.
    if (box.current?.showPopover) { box.current.hidePopover(); box.current.showPopover(); }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(false), 2800);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div ref={box} id="toast" popover="manual" role="status" aria-live="polite" className={shown ? "show" : ""}>
        {msg}
      </div>
    </ToastContext.Provider>
  );
}

export function confetti() {
  const colors = ["var(--sun-1)", "var(--sun-2)", "var(--sun-3)", "var(--cream)"];
  const host = [...document.querySelectorAll("dialog[open]")].pop() ?? document.body;
  for (let i = 0; i < 40; i++) {
    const c = document.createElement("i");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.4 + "s";
    host.appendChild(c);
    setTimeout(() => c.remove(), 2200);
  }
}
