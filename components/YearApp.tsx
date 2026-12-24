"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { addDays, alertLabel, DEFAULT, dueAlerts, normalize, nowHM, removeDemoData, scheduled, streak, today, toMinutes, treatInfo } from "@/lib/model";
import { notify } from "@/lib/notify";
import { loadState, saveState, signOut as authSignOut } from "@/lib/supabase";
import type { State, User, View } from "@/lib/types";
import logo from "@/public/brand/logo.png";
import logoLg from "@/public/brand/logo-lg.png";
import { CheckInModal } from "./CheckIn";
import { BellIcon, CalendarIcon, GoalIcon, HabitIcon, HomeIcon, LogoutIcon, MenuIcon, MoneyIcon, ResultsIcon, SettingsIcon } from "./icons";
import { Modal } from "./Modal";
import { confetti, useToast } from "./Toast";
import { Goals } from "./views/Goals";
import { Habits } from "./views/Habits";
import { Schedule } from "./views/Schedule";
import { Money } from "./views/Money";
import { Settings } from "./views/Settings";
import { Calendar } from "./views/Calendar";
import { Results } from "./views/Results";
import { Today } from "./views/Today";
import { YearContext, type ModalSpec, type YearCtx } from "./YearContext";
import { ThemeToggle } from "./Theme";

const VIEWS: Record<View, { title: string; short: string; side: string; Icon: ComponentType<{ className?: string }>; Page: ComponentType }> = {
  today: { title: "Today", short: "Today", side: "Today", Icon: HomeIcon, Page: Today },
  calendar: { title: "Calendar", short: "Cal", side: "Calendar", Icon: CalendarIcon, Page: Calendar },
  results: { title: "Results", short: "Stats", side: "Results", Icon: ResultsIcon, Page: Results },
  goals: { title: "Goals & plans", short: "Goals", side: "Goals", Icon: GoalIcon, Page: Goals },
  habits: { title: "Habits", short: "Habits", side: "Habits", Icon: HabitIcon, Page: Habits },
  schedule: { title: "Schedule", short: "Sched", side: "Schedule", Icon: BellIcon, Page: Schedule },
  money: { title: "The million tracker", short: "Money", side: "Million tracker", Icon: MoneyIcon, Page: Money },
  settings: { title: "Settings", short: "Settings", side: "Settings", Icon: SettingsIcon, Page: Settings },
};
const SIDE: View[] = ["today", "calendar", "results", "goals", "habits", "schedule", "money"];
const BOTTOM: View[] = ["today", "calendar", "results", "goals", "habits", "schedule", "money"];

export function YearApp({ user }: { user: User }) {
  const toast = useToast();
  const [S, setS] = useState<State | null>(null);
  const Sref = useRef<State | null>(null);
  const [sync, setSync] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loadDetail, setLoadDetail] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(location.search).get("view");
    if (v === "reminders") return "schedule"; // old links
    return v && v in VIEWS ? (v as View) : "today";
  });
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("22.sidebar") === "collapsed"; } catch { return false; }
  });
  const [modal, setModal] = useState<ModalSpec | null>(null);
  const [checkIn, setCheckIn] = useState(false);
  const [modalKey, setModalKey] = useState(0);
  const [openGoals, setOpenGoals] = useState<Set<string>>(() => new Set());
  const [, setTick] = useState(0); // re-render for time-based UI (new day, notification permission)
  const saveTimer = useRef<number>(undefined);
  const pendingDone = useRef<string | null>(null);

  const persist = useCallback((next: State) => {
    setSync(navigator.onLine ? "Saving to database…" : "Offline · not synced");
    clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      try {
        await saveState(user, next);
        setSync("✓ Saved to cloud");
      } catch (err) {
        console.warn("[22] save failed:", describeError(err));
        setSync("⚠ Database save failed · retry when online");
      }
    }, 600);
  }, [user]);

  const replaceState = useCallback((next: State) => {
    Sref.current = next;
    setS(next);
    persist(next);
  }, [persist]);

  const update = useCallback((fn: (d: State) => void) => {
    const next = structuredClone(Sref.current!);
    fn(next);
    replaceState(next);
    return next;
  }, [replaceState]);

  const markHabit = useCallback((id: string, force?: boolean, day = today()) => {
    if (day > today()) return;
    const prev = Sref.current?.habits.find((x) => x.id === id);
    if (!prev) return;
    const was = !!prev.log[day];
    const now = force ?? !was;
    const next = update((d) => {
      const h = d.habits.find((x) => x.id === id)!;
      if (now) { h.log[day] = true; delete h.skips[day]; } else delete h.log[day];
    });
    if (!now || was) return;
    const h = next.habits.find((x) => x.id === id)!;
    const t = treatInfo(h);
    if (h.treat && t.done % t.every === 0) { confetti(); toast(`🎁 Treat unlocked: ${h.treat}!`); return; }
    const due = next.habits.filter((x) => scheduled(x, day));
    if (due.length && due.every((x) => x.log[day])) { confetti(); toast("Perfect day. Every habit done. 💚"); return; }
    const st = streak(h);
    toast(st > 1 ? `🔥 ${st} in a row!` : "Done. One step closer.");
  }, [update, toast]);

  const skipHabit = useCallback((id: string, day: string) => {
    update((d) => {
      const h = d.habits.find((x) => x.id === id);
      if (!h) return;
      if (h.skips[day]) delete h.skips[day]; else h.skips[day] = true;
    });
  }, [update]);

  const openCheckIn = useCallback(() => setCheckIn(true), []);

  const askPermission = useCallback(async (loud = false) => {
    if (!("Notification" in window)) { if (loud) toast("Notifications aren't supported here."); return false; }
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") { if (loud) toast("Notifications are blocked in your browser settings."); return false; }
    const p = await Notification.requestPermission();
    setTick((t) => t + 1);
    if (p === "granted") toast("Notifications on. 22 will keep you on track.");
    return p === "granted";
  }, [toast]);

  const checkDue = useCallback(() => {
    const cur = Sref.current;
    if (!cur) return;
    const k = today();
    const alerts = dueAlerts(cur, k, toMinutes(nowHM())).filter((a) => cur.fired[a.key] !== a.day);
    if (!alerts.length) return;
    const next = structuredClone(cur);
    // Keys hold the time and lead, so drop old ones instead of letting them pile up.
    for (const [key, day] of Object.entries(next.fired)) if (day < addDays(k, -1)) delete next.fired[key];
    for (const a of alerts) next.fired[a.key] = a.day;
    replaceState(next);
    for (const { key, before, slot } of alerts) {
      const st = slot.habit ? streak(slot.habit) : 0;
      const body = st ? `Keep your 🔥 streak of ${st} alive.` : slot.habit?.treat ? `Every check-in gets you closer to: ${slot.habit.treat}` : `Scheduled for ${slot.time}`;
      notify(`${alertLabel(before)}: ${slot.title}`, body, key,
        slot.habit ? { habit: slot.habit.id } : {}, slot.habit ? [{ action: "done", title: "✓ Done" }] : []);
    }
  }, [replaceState]);

  // Load the signed-in user's real account data from Supabase. New accounts start empty.
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(location.search);
    pendingDone.current = params.get("done");
    if (location.search) history.replaceState(null, "", location.pathname);

    (async () => {
      let data: State | null = null;
      try {
        const remote = await loadState(user);
        if (remote) {
          const cleaned = removeDemoData(normalize(remote));
          data = cleaned.state;
          if (cleaned.changed) await saveState(user, data);
        }
        else {
          data = normalize(structuredClone(DEFAULT));
          await saveState(user, data);
        }
      } catch (err) {
        console.warn("[22] load failed:", describeError(err));
        if (alive) setLoadDetail(describeError(err));
        if (alive) setLoadError("Could not load your account data from the database. Check your connection and try again.");
        return;
      }
      if (!alive) return;
      // Email reminders are sent server-side, so remember this device's timezone.
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && data.profile.timezone !== tz) {
        data.profile.timezone = tz;
        saveState(user, data).catch((err) => console.warn("[22] timezone save failed:", describeError(err)));
      }
      setLoadError("");
      Sref.current = data;
      setS(data);
      setSync("✓ Synced with database");
      // Welcome check-in, once per sign-in and day in this tab.
      try {
        if (sessionStorage.getItem("22.checkin") !== today()) { sessionStorage.setItem("22.checkin", today()); setCheckIn(true); }
      } catch { setCheckIn(true); }
      if (pendingDone.current) { markHabit(pendingDone.current, true); pendingDone.current = null; }
      checkDue();
    })();
    return () => { alive = false; };
  }, [user, persist, markHabit, checkDue, loadAttempt]);

  // Reminders, new-day rollover, online/offline and service-worker "Done" taps.
  useEffect(() => {
    let currentDay = today();
    const tick = () => {
      if (today() !== currentDay) { currentDay = today(); setTick((t) => t + 1); }
      checkDue();
    };
    const iv = window.setInterval(tick, 20000);
    const onVisible = () => { if (!document.hidden) { tick(); setTick((t) => t + 1); } };
    const onOnline = () => Sref.current && persist(Sref.current);
    const onOffline = () => setSync("Offline · changes won’t sync");
    const onSw = (e: MessageEvent) => { if (e.data?.done && Sref.current) markHabit(e.data.done, true); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    navigator.serviceWorker?.addEventListener("message", onSw);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      navigator.serviceWorker?.removeEventListener("message", onSw);
    };
  }, [checkDue, persist, markHabit]);

  const toggleSidebar = useCallback(() => setCollapsed((c) => {
    try { localStorage.setItem("22.sidebar", c ? "open" : "collapsed"); } catch {}
    return !c;
  }), []);

  const nav = useCallback((v: View) => { setView(v); window.scrollTo({ top: 0, behavior: "smooth" }); }, []);

  const openModal = useCallback((m: ModalSpec) => { setModal(m); setModalKey((n) => n + 1); }, []);

  const toggleGoal = useCallback((id: string) => setOpenGoals((prev) => {
    const s = new Set(prev);
    if (s.has(id)) s.delete(id); else s.add(id);
    return s;
  }), []);

  const toggleStep = useCallback((gid: string, sid: string) => {
    const next = update((d) => {
      const s = d.goals.find((x) => x.id === gid)?.steps.find((x) => x.id === sid);
      if (s) s.done = !s.done;
    });
    const g = next.goals.find((x) => x.id === gid);
    if (!g?.steps.find((x) => x.id === sid)?.done) return;
    if (g.steps.every((x) => x.done)) { confetti(); toast(`Plan complete: ${g.title}! 🏆`); }
    else toast("Step done. Next!");
  }, [update, toast]);

  const claimTreat = useCallback((id: string) => {
    const next = update((d) => { const h = d.habits.find((x) => x.id === id)!; h.claimed = (h.claimed || 0) + 1; });
    confetti();
    toast(`Enjoy it: ${next.habits.find((x) => x.id === id)!.treat}. You earned it.`);
  }, [update, toast]);

  const signOut = useCallback(async () => {
    clearTimeout(saveTimer.current);
    if (Sref.current) await saveState(user, Sref.current).catch(() => {});
    try { sessionStorage.removeItem("22.checkin"); } catch {}
    await authSignOut();
  }, [user]);

  const ctx = useMemo<YearCtx>(() => ({
    S: S!, user, view, sync, openGoals, update, replaceState, nav, toast, askPermission, markHabit, skipHabit, openCheckIn,
    openModal, toggleGoal, toggleStep, claimTreat, signOut,
  }), [S, user, view, sync, openGoals, update, replaceState, nav, toast, askPermission, markHabit, skipHabit, openCheckIn, openModal, toggleGoal, toggleStep, claimTreat, signOut]);

  useEffect(() => { document.title = `${VIEWS[view].title} · 22`; }, [view]);

  if (loadError) return (
    <main className="min-h-screen grid place-items-center p-5">
      <section className="card w-full max-w-md text-center">
        <h1 className="text-xl font-bold">Your account data couldn’t load</h1>
        <p className="text-muted/80 mt-2">{loadError}</p>
        {loadDetail && <p className="text-xs text-muted/55 mt-3 break-words">{loadDetail}</p>}
        <div className="flex justify-center gap-2 mt-5">
          <button className="btn btn-sm" onClick={() => { setLoadError(""); setLoadAttempt((n) => n + 1); }}>Retry</button>
          <button className="btn-ghost btn-sm" onClick={() => { void signOut(); }}>Sign out</button>
        </div>
      </section>
    </main>
  );
  if (!S) return <Splash />;

  const h = new Date().getHours();
  const greet = `${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}${S.profile.name ? ", " + S.profile.name : ""}`;
  const { Page } = VIEWS[view];
  const now = new Date();
  const dateLabel = `${now.toLocaleDateString("en-GB", { weekday: "short" })}, ${now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
  const initial = (S.profile.name || user.email || "?").trim().charAt(0).toUpperCase();
  const syncProblem = sync.startsWith("⚠") || sync.startsWith("Offline");
  const notifyOn = "Notification" in window && Notification.permission === "granted";

  return (
    <YearContext.Provider value={ctx}>
      <aside className={`dash-side ${collapsed ? "collapsed" : ""}`}>
        <div className="dash-brand">
          <Image src={logo} alt="Year 22" className={`brand-logo h-auto ${collapsed ? "w-12" : "w-24"}`} priority />
        </div>
        <nav className="dash-nav">
          {SIDE.map((id) => {
            const { Icon, side: label } = VIEWS[id];
            return (
              <button key={id} onClick={() => nav(id)} className={`dash-link ${view === id ? "active" : ""}`} aria-current={view === id ? "page" : undefined} title={collapsed ? label : undefined}>
                <Icon /><span className="dash-label">{label}</span>
              </button>
            );
          })}
        </nav>
        <div className="dash-foot">
          <button onClick={() => nav("settings")} className={`dash-link ${view === "settings" ? "active" : ""}`} aria-current={view === "settings" ? "page" : undefined} title={collapsed ? "Settings" : undefined}>
            <SettingsIcon /><span className="dash-label">Settings</span>
          </button>
          <button onClick={signOut} className="dash-link dash-signout" title={collapsed ? "Sign out" : undefined}>
            <LogoutIcon /><span className="dash-label">Sign out</span>
          </button>
        </div>
      </aside>

      <div className={`dash-main ${collapsed ? "collapsed" : ""}`}>
        <header className="dash-top safe-top">
          <div className="flex items-center gap-3 lg:gap-4 min-w-0">
            <button onClick={toggleSidebar} className="dash-menu hidden lg:grid" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
              <MenuIcon className={`w-6 h-6 transition-transform ${collapsed ? "rotate-180" : ""}`} />
            </button>
            <Image src={logo} alt="" className="brand-logo lg:hidden w-11 h-auto" priority />
            <div className="min-w-0 flex items-baseline gap-3">
              <h1 className="font-serif text-xl lg:text-[1.75rem] leading-tight whitespace-nowrap">{VIEWS[view].title}</h1>
              <p className="hidden 2xl:block text-sm text-muted/70 truncate">{greet}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-none">
            {syncProblem && <span className="hidden md:inline text-xs font-semibold text-flame whitespace-nowrap">{sync}</span>}
            <span className="dash-date hidden xl:inline">{dateLabel}</span>
            <ThemeToggle iconOnly className="dash-icon-btn" />
            <button onClick={() => askPermission(true)} className="dash-icon-btn relative" aria-label={notifyOn ? "Notifications are on" : "Turn on notifications"} title={notifyOn ? "Notifications are on" : "Turn on notifications"}>
              <BellIcon className="w-5 h-5" />
              {!notifyOn && <span className="dash-bell-dot" aria-hidden="true" />}
            </button>
            <span className="hidden sm:block w-px h-8 bg-[var(--line)]" aria-hidden="true" />
            <button onClick={() => nav("settings")} className="dash-avatar" aria-label={`Account settings for ${user.email}`} title={`${user.email}${sync ? " · " + sync : ""}`}>
              {initial}
            </button>
            <button onClick={signOut} className="dash-signout-btn hidden sm:inline-flex" aria-label="Sign out">
              <LogoutIcon className="w-5 h-5" /><span className="hidden xl:inline">Sign out</span>
            </button>
          </div>
        </header>
        <main className="px-4 lg:px-10 pt-6 lg:pt-8 pb-32 lg:pb-12 max-w-6xl">
          <Page />
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom">
        <div className="max-w-xl mx-auto m-3 bg-panel/90 backdrop-blur-xl border border-white/10 text-cream rounded-2xl shadow-xl shadow-black/50 grid grid-cols-7 p-1.5">
          {BOTTOM.map((id) => {
            const { Icon, short } = VIEWS[id];
            return (
              <button key={id} onClick={() => nav(id)} className={`nav-btn ${view === id ? "active" : ""}`}>
                <Icon /><span>{short}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {checkIn && <CheckInModal onClose={() => setCheckIn(false)} />}
      {modal && <Modal key={modalKey} spec={modal} onClose={() => setModal(null)} />}
    </YearContext.Provider>
  );
}

// Supabase errors are plain objects that log as "{}"; pull out the useful fields.
function describeError(err: unknown) {
  const e = err as { message?: string; code?: string; details?: string; hint?: string } | null;
  return [e?.code, e?.message, e?.details, e?.hint].filter(Boolean).join(" · ") || String(err);
}

export function Splash() {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-night">
      <Image src={logoLg} alt="22" priority className="brand-logo splash-logo w-64 sm:w-80 h-auto" />
    </div>
  );
}
