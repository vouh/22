"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { canSwitch, cleanDesign, colorsOf, designVars, NO_DESIGN, themeOf, type Design, type Theme } from "@/lib/design";
import { pickedDesign } from "@/lib/plans";
import { MoonIcon, SunIcon } from "./icons";

/** Whose look is showing. Kept on the device while they are signed in, so the app opens in it straight away. */
type Look = { code: string; /** Whose wording the landing page uses. */ owner: boolean; design: Design; /** Version and data of the saved hero image. */ hero: { v: string; src: string } };

type LookCtx = {
  theme: Theme;
  toggle: () => void;
  /** Own background colours fix the theme, so there is nothing to switch. */
  canToggle: boolean;
  /** False until the remembered look has been read. */
  loaded: boolean;
  code: string;
  owner: boolean;
  design: Design;
  heroVersion: string;
  /** The person's own image, or "" for the original. */
  heroSrc: string;
  setLook: (next: Partial<Look>) => void;
  /** Back to the public look, in the colour picked on this device. */
  forget: () => void;
  /** Shows a design without saving it; null goes back to the saved one. */
  preview: (d: Design | null) => void;
};

const EMPTY: Look = { code: "", owner: false, design: NO_DESIGN, hero: { v: "", src: "" } };
const IMAGE = /^data:image\/(webp|jpeg);base64,/;

const read = <T,>(key: string): Partial<T> => { try { return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {}; } catch { return {}; } };
const store = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

const LookContext = createContext<LookCtx | null>(null);

export function useLook() {
  const ctx = useContext(LookContext);
  if (!ctx) throw new Error("useLook must be used inside <ThemeProvider>");
  return ctx;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<Theme>("dark");
  const [look, setLookState] = useState<Look>(EMPTY);
  const [draft, setDraft] = useState<Design | null>(null);
  const [loaded, setLoaded] = useState(false);
  const applied = useRef<string[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let saved: string | null = null;
      try { saved = localStorage.getItem("22.theme"); } catch {}
      setChosen(saved === "light" || saved === "dark" ? saved : window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      const l = read<{ code: string; owner: boolean; design: unknown }>("22.look");
      const h = read<Look["hero"]>("22.hero");
      const src = typeof h.src === "string" && IMAGE.test(h.src) ? h.src : "";
      setLookState({ code: typeof l.code === "string" ? l.code : "", owner: l.owner === true, design: cleanDesign(l.design), hero: { v: src && typeof h.v === "string" ? h.v : "", src } });
      // Set before the first paint by the script in app/layout.tsx.
      applied.current = [...document.documentElement.style].filter((k) => k.startsWith("--"));
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const design = draft ?? look.design;
  const theme = themeOf(design, chosen);

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    const vars = designVars(design, chosen);
    for (const k of applied.current) if (!(k in vars)) root.style.removeProperty(k);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    applied.current = Object.keys(vars);
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colorsOf(design, chosen).background);
    if (!draft) store("22.boot", { theme, vars });
  }, [loaded, design, draft, chosen, theme]);

  const setLook = useCallback((next: Partial<Look>) => setLookState((prev) => {
    const now = { ...prev, ...next };
    if (JSON.stringify(now) === JSON.stringify(prev)) return prev;
    store("22.look", { code: now.code, owner: now.owner, design: now.design });
    if (now.hero !== prev.hero) store("22.hero", now.hero);
    return now;
  }), []);

  const forget = useCallback(() => setLook({ ...EMPTY, design: pickedDesign() }), [setLook]);

  const toggle = useCallback(() => setChosen((t) => {
    const next = t === "dark" ? "light" : "dark";
    try { localStorage.setItem("22.theme", next); } catch {}
    return next;
  }), []);

  const value = useMemo<LookCtx>(() => ({
    theme, toggle, canToggle: canSwitch(design), loaded, code: look.code, owner: look.owner, design: look.design, heroVersion: look.hero.v,
    heroSrc: look.design.hero && look.design.hero === look.hero.v ? look.hero.src : "",
    setLook, forget, preview: setDraft,
  }), [theme, toggle, design, loaded, look, setLook, forget]);

  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}

export function ThemeToggle({ className = "", iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const { theme, toggle, canToggle } = useLook();
  if (!canToggle) return null;
  const next = theme === "dark" ? "light" : "dark";
  if (iconOnly) return (
    <button type="button" onClick={toggle} className={className} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === "dark" ? <SunIcon className="w-5 h-5" /> : <MoonIcon className="w-5 h-5" />}
    </button>
  );
  return (
    <button type="button" onClick={toggle} className={`theme-toggle ${className}`} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
      <span>{theme === "dark" ? "Light" : "Dark"}</span>
    </button>
  );
}
