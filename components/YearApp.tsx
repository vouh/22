"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { addDays, alertLabel, DEFAULT, dueAlerts, normalize, nowHM, removeDemoData, scheduled, streak, today, toMinutes, treatInfo } from "@/lib/model";
import { chime, notify, notifPermission, readySound } from "@/lib/notify";
import { breakOver, holdHabits, settle } from "@/lib/pause";
import { enablePush, pushOn, pushTurnedOff } from "@/lib/push-client";
import { loadHero, loadState, myAccessCode, resetPlan as requestReset, saveState, signOut as authSignOut } from "@/lib/supabase";
import type { ResetKind } from "@/lib/reset";
import type { State, User, View } from "@/lib/types";
import { pickedDesign, SITE_NAME } from "@/lib/plans";
import { People } from "./Accounts";
import { Brand } from "./Brand";
import { BreakBanner } from "./Break";
import { CheckInModal } from "./CheckIn";
import { BellIcon, CalendarIcon, ClockIcon, CloseIcon, GearIcon, GoalIcon, HabitIcon, HomeIcon, LogoutIcon, MenuIcon, MoneyIcon, MoreIcon, PeopleIcon, PaletteIcon, UserIcon, GlobeIcon, ResultsIcon, SettingsIcon } from "./icons";
import { Modal } from "./Modal";
import { NotifyPrompt } from "./NotifyPrompt";
import { confetti, useToast } from "./Toast";
import { Goals } from "./views/Goals";
import { Habits } from "./views/Habits";
import { Schedule } from "./views/Schedule";
import { Money } from "./views/Money";
import { Settings } from "./views/Settings";
import { Design } from "./views/Design";
import { Calendar } from "./views/Calendar";
import { Reminders } from "./views/Reminders";
import { Results } from "./views/Results";
import { Today } from "./views/Today";
import { YearContext, type ModalSpec, type YearCtx } from "./YearContext";
import { ThemeToggle, useLook } from "./Theme";

const VIEWS: Record<View, { title: string; short: string; side: string; Icon: ComponentType<{ className?: string }>; Page: ComponentType }> = {
  today: { title: "Today", short: "Today", side: "Today", Icon: HomeIcon, Page: Today },
  calendar: { title: "Calendar", short: "Cal", side: "Calendar", Icon: CalendarIcon, Page: Calendar },
  results: { title: "Results", short: "Stats", side: "Results", Icon: ResultsIcon, Page: Results },
  goals: { title: "Goals & plans", short: "Goals", side: "Goals", Icon: GoalIcon, Page: Goals },
  habits: { title: "Habits", short: "Habits", side: "Habits", Icon: HabitIcon, Page: Habits },
  schedule: { title: "Schedule", short: "Sched", side: "Schedule", Icon: ClockIcon, Page: Schedule },
  reminders: { title: "Reminders", short: "Remind", side: "Reminders", Icon: BellIcon, Page: Reminders },
  money: { title: "Million tracker", short: "Money", side: "Million tracker", Icon: MoneyIcon, Page: Money },
  settings: { title: "Settings", short: "Settings", side: "Settings", Icon: SettingsIcon, Page: Settings },
  design: { title: "Customize", short: "Customize", side: "Customize", Icon: PaletteIcon, Page: Design },
  people: { title: "People", short: "People", side: "People", Icon: PeopleIcon, Page: People },
};
/** The owner tracks a million; everyone else tracks a target they set themselves. */
const viewOf = (id: View, owner: boolean) => (id === "money" && !owner ? { ...VIEWS.money, title: "Financial target tracker", side: "Financial target" } : VIEWS[id]);
const SIDE: View[] = ["today", "calendar", "results", "goals", "habits", "schedule", "reminders", "money", "design"];
/** Only the owner manages accounts. */
const sideOf = (owner: boolean): View[] => (owner ? [...SIDE, "people"] : SIDE);
/** The bottom bar holds the everyday pages; "More" opens a side panel with all of them. */
const BOTTOM: View[] = ["today", "calendar", "goals", "habits"];

/** The front pages someone can look at while signed in. */
export type Visit = "profile" | "public";
const VISITS = [{ to: "profile", label: "My profile", Icon: UserIcon }, { to: "public", label: "Public site", Icon: GlobeIcon }] as const;

export function YearApp({ user, openReset, onVisit }: { user: User; openReset: () => void; onVisit: (to: Visit) => void }) {
  const toast = useToast();
  const [S, setS] = useState<State | null>(null);
  const Sref = useRef<State | null>(null);
  const [sync, setSync] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loadDetail, setLoadDetail] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(location.search).get("view");
    return v && v in VIEWS && (v !== "people" || user.owner) ? (v as View) : "today";
  });
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("22.sidebar") === "collapsed"; } catch { return false; }
  });
  const [modal, setModal] = useState<ModalSpec | null>(null);
  const [checkIn, setCheckIn] = useState(false);
  const [more, setMore] = useState(false);
  const [modalKey, setModalKey] = useState(0);
  const [openGoals, setOpenGoals] = useState<Set<string>>(() => new Set());
  const [, setTick] = useState(0); // re-render for time-based UI (new day, notification permission)
  const saveTimer = useRef<number>(undefined);
  const dirty = useRef(false);
  const saving = useRef<Promise<void> | null>(null);
  const pendingDone = useRef<string | null>(null);

  /** Picks up changes made on another device, unless there are unsaved ones here. */
  const refresh = useCallback(async () => {
    const before = Sref.current;
    if (!before || dirty.current || document.hidden || !navigator.onLine) return;
    try {
      const remote = await loadState(user);
      if (!remote || dirty.current || Sref.current !== before) return;
      const next = settle(normalize(remote), today());
      if (JSON.stringify(next) === JSON.stringify(before)) return;
      Sref.current = next;
      setS(next);
    } catch (err) { console.warn("[22] refresh failed:", describeError(err)); }
  }, [user]);

  /** Saves the latest state if it has unsaved changes. Failed saves stay unsaved and are retried. */
  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    // One save at a time, so an older copy can never land after a newer one.
    while (saving.current) await saving.current;
    const next = Sref.current;
    if (!next || !dirty.current) return;
    saving.current = (async () => {
      try {
        await saveState(user, next);
        if (Sref.current === next) { dirty.current = false; setSync("✓ Saved to cloud"); }
      } catch (err) {
        if ((err as { code?: string })?.code === "plan_reset") { // this page still had the plan from before
          dirty.current = false;
          setSync("");
          toast("Your plan was reset on another device. Loading it now.");
          void refresh();
          return;
        }
        console.warn("[22] save failed:", describeError(err));
        setSync("⚠ Database save failed · retrying");
      } finally { saving.current = null; }
    })();
    await saving.current;
  }, [user, refresh, toast]);

  const persist = useCallback(() => {
    dirty.current = true;
    setSync(navigator.onLine ? "Saving to database…" : "Offline · not synced");
    clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flush, 600);
  }, [flush]);

  const replaceState = useCallback((next: State) => {
    Sref.current = next;
    setS(next);
    persist();
  }, [persist]);

  const update = useCallback((fn: (d: State) => void) => {
    const next = structuredClone(Sref.current!);
    fn(next);
    if (next.profile.pausedAt) holdHabits(next, today()); // habits added on a break wait as well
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
    if (!("Notification" in window)) { if (loud) toast(/iPhone|iPad/i.test(navigator.userAgent) ? "Add Mustar Plan to your Home Screen, then turn this on from there." : "Notifications aren't supported here."); return false; }
    if (Notification.permission === "denied") { if (loud) toast("Notifications are blocked in your browser settings."); return false; }
    const asked = Notification.permission === "default";
    if ((await Notification.requestPermission()) !== "granted") {
      setTick((t) => t + 1);
      if (loud) toast("Notifications are still off. You can turn them on in Settings.");
      return false;
    }
    if (loud || (!pushOn() && !pushTurnedOff())) {
      try {
        await enablePush(loud || asked);
        if (loud || asked) toast("Notifications are on for this device.");
      } catch (err) {
        console.warn("[22] push failed:", describeError(err));
        if (loud || asked) toast("Notifications only work while the app is open for now. Try again in Settings.");
      }
    }
    setTick((t) => t + 1);
    return true;
  }, [toast]);

  const checkDue = useCallback(() => {
    const cur = Sref.current;
    if (!cur) return;
    const k = today();
    if (breakOver(cur, k)) replaceState(settle(cur, k)); // back from a break today
    // What this device already showed. Kept off the account so an idle tab never saves over newer data.
    let fired: Record<string, string> = {};
    try { fired = JSON.parse(localStorage.getItem("22.fired") ?? "{}"); } catch {}
    const alerts = dueAlerts(Sref.current!, k, toMinutes(nowHM())).filter((a) => fired[a.key] !== a.day);
    if (!alerts.length) return;
    // Keys hold the time and lead, so drop old ones instead of letting them pile up.
    const next = Object.fromEntries(Object.entries(fired).filter(([, day]) => day >= addDays(k, -1)));
    for (const a of alerts) next[a.key] = a.day;
    try { localStorage.setItem("22.fired", JSON.stringify(next)); } catch {}
    chime();
    toast(`${alertLabel(alerts[0].before)}: ${alerts[0].slot.title}${alerts.length > 1 ? ` and ${alerts.length - 1} more` : ""}`);
    if (pushOn()) return; // the server sends this device its notifications, so don't show them twice
    for (const { key, before, slot } of alerts) {
      const st = slot.habit ? streak(slot.habit) : 0;
      const body = st ? `Keep your 🔥 streak of ${st} alive.` : slot.habit?.treat ? `Every check-in gets you closer to: ${slot.habit.treat}` : slot.note || `Scheduled for ${slot.time}`;
      notify(`${alertLabel(before)}: ${slot.title}`, body, key,
        slot.habit ? { habit: slot.habit.id } : {}, slot.habit ? [{ action: "done", title: "✓ Done" }] : []);
    }
  }, [toast, replaceState]);

  // Load the signed-in user's real account data from Supabase. New accounts start empty.
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(location.search);
    pendingDone.current = params.get("done");
    if (location.search) history.replaceState(null, "", location.pathname);

    (async () => {
      let data: State | null = null;
      let isNew = false;
      let backFromBreak = false;
      try {
        const remote = await loadState(user);
        if (remote) {
          const cleaned = removeDemoData(normalize(remote));
          data = cleaned.state;
          if (cleaned.changed) await saveState(user, data);
          if (breakOver(data, today())) { data = settle(data, today()); backFromBreak = true; }
        }
        else {
          data = normalize(structuredClone(DEFAULT));
          data.profile.name = user.name;
          if (!user.owner) data.design = pickedDesign(); // the colour they chose on the public page
          isNew = true; // saved below, so a new person doesn't wait for it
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
        if (!isNew) saveState(user, data).catch((err) => console.warn("[22] timezone save failed:", describeError(err)));
      }
      setLoadError("");
      Sref.current = data;
      setS(data);
      setSync("✓ Synced with database");
      if (isNew || backFromBreak) persist();
      // Welcome check-in, once per sign-in and day in this tab.
      try {
        if (!data.profile.pausedAt && sessionStorage.getItem("22.checkin") !== today()) { sessionStorage.setItem("22.checkin", today()); setCheckIn(true); }
      } catch { setCheckIn(true); }
      if (pendingDone.current) { markHabit(pendingDone.current, true); pendingDone.current = null; }
      checkDue();
    })();
    return () => { alive = false; };
  }, [user, markHabit, checkDue, loadAttempt, persist]);

  // Keeps this device known to the server, and moves it to this account if someone else used it before.
  useEffect(() => {
    if (notifPermission() === "granted" && !pushTurnedOff()) enablePush(false).then(() => setTick((t) => t + 1), (err) => console.warn("[22] push failed:", describeError(err)));
  }, [user]);

  useEffect(() => {
    window.addEventListener("pointerdown", readySound);
    return () => window.removeEventListener("pointerdown", readySound);
  }, []);

  // Reminders, new-day rollover, online/offline and service-worker "Done" taps.
  useEffect(() => {
    let currentDay = today();
    let ticks = 0;
    const tick = () => {
      if (dirty.current) { if (navigator.onLine) void flush(); }
      else if (++ticks % 3 === 0) void refresh();
      if (today() !== currentDay) { currentDay = today(); setTick((t) => t + 1); }
      checkDue();
    };
    const iv = window.setInterval(tick, 20000);
    const onVisible = () => {
      if (document.hidden) { void flush(); return; } // leaving: don't wait for the save delay
      tick();
      void refresh();
      setTick((t) => t + 1);
    };
    const onOnline = () => { setSync(""); void flush().then(refresh); };
    const onOffline = () => setSync("Offline · changes save when you’re back online");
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
  }, [checkDue, flush, refresh, markHabit]);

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
    await flush();
    try { sessionStorage.removeItem("22.checkin"); } catch {}
    await authSignOut();
  }, [flush]);

  const resetPlan = useCallback(async (kind: ResetKind, code: string) => {
    await flush();
    if (dirty.current) throw { code: "reset_unsaved" };
    const next = normalize(await requestReset(kind, code));
    clearTimeout(saveTimer.current);
    dirty.current = false;
    Sref.current = next;
    setS(next);
    setOpenGoals(new Set());
    setSync("✓ Synced with database");
    nav("today");
  }, [flush, nav]);

  /** Leaves for a front page once everything is saved, since this page closes. */
  const visit = async (to: Visit) => {
    await flush();
    if (dirty.current) { toast("Your last change isn't saved yet. Try again in a moment."); return; }
    onVisit(to);
  };

  const ctx = useMemo<YearCtx>(() => ({
    S: S!, user, view, sync, openGoals, update, replaceState, nav, toast, askPermission, markHabit, skipHabit, openCheckIn,
    openModal, toggleGoal, toggleStep, claimTreat, signOut, resetPlan, openReset,
  }), [S, user, view, sync, openGoals, update, replaceState, nav, toast, askPermission, markHabit, skipHabit, openCheckIn, openModal, toggleGoal, toggleStep, claimTreat, signOut, resetPlan, openReset]);

  // Keep this device's remembered look the same as the signed-in account.
  const { setLook, heroVersion, code: knownCode } = useLook();
  const hadCode = useRef(!!knownCode);
  const design = S?.design;
  const hero = design?.hero ?? "";
  useEffect(() => { if (design) setLook({ design, owner: user.owner }); }, [design, user.owner, setLook]);
  useEffect(() => {
    if (!hero || hero === heroVersion) return;
    let alive = true;
    loadHero(user).then((src) => { if (alive && src) setLook({ hero: { v: hero, src } }); }, (err) => console.warn("[22] hero image failed:", describeError(err)));
    return () => { alive = false; };
  }, [hero, heroVersion, user, setLook]);
  useEffect(() => {
    let alive = true;
    myAccessCode().then((code) => {
      if (!alive) return;
      setLook({ code });
      if (!hadCode.current) toast("Your access code is on Today. Tap it to see it.");
      hadCode.current = true;
    }, (err) => console.warn("[22] access code failed:", describeError(err)));
    return () => { alive = false; };
  }, [user, setLook, toast]);

  useEffect(() => {
    document.title = `${viewOf(view, user.owner).title} · ${SITE_NAME}`;
    return () => { document.title = SITE_NAME; };
  }, [view, user.owner]);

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
  const notifyOn = pushOn();

  return (
    <YearContext.Provider value={ctx}>
      <aside className={`dash-side ${collapsed ? "collapsed" : ""}`}>
        <div className="dash-brand">
          <Brand mark={collapsed ? "text-2xl" : "text-xl"} iconOnly={collapsed} />
        </div>
        <nav className="dash-nav">
          {sideOf(user.owner).map((id) => {
            const { Icon, side: label } = viewOf(id, user.owner);
            return (
              <button key={id} onClick={() => nav(id)} className={`dash-link ${view === id ? "active" : ""}`} aria-current={view === id ? "page" : undefined} title={collapsed ? label : undefined}>
                <Icon /><span className="dash-label">{label}</span>
              </button>
            );
          })}
          {VISITS.map(({ to, label, Icon }) => (
            <button key={to} onClick={() => void visit(to)} className="dash-link" title={collapsed ? label : undefined}><Icon /><span className="dash-label">{label}</span></button>
          ))}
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
            <span className="lg:hidden flex-none"><Brand mark="text-xl" iconOnly /></span>
            <div className="min-w-0 flex items-baseline gap-3">
              <h1 className="font-serif text-lg sm:text-xl lg:text-[1.75rem] leading-tight truncate">{viewOf(view, user.owner).title}</h1>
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
            <button popoverTarget="profile-menu" className="dash-avatar" aria-label={`Profile menu for ${user.email}`} title={`${user.email}${sync ? " · " + sync : ""}`}>
              {/* The sidebar's Settings link is hidden below lg, so show a gear there. */}
              <GearIcon className="w-5 h-5 lg:hidden" /><span className="hidden lg:inline">{initial}</span>
            </button>
            <button onClick={signOut} className="dash-signout-btn hidden sm:inline-flex" aria-label="Sign out">
              <LogoutIcon className="w-5 h-5" /><span className="hidden xl:inline">Sign out</span>
            </button>
            <div id="profile-menu" popover="auto" className="profile-menu" onClick={(e) => { if ((e.target as Element).closest("button")) e.currentTarget.hidePopover(); }}>
              <p className="px-3 pt-2 pb-3 border-b border-[var(--line)] mb-1">
                {S.profile.name && <b className="block truncate">{S.profile.name}</b>}
                <span className="block text-xs text-muted/60 truncate">{user.email}</span>
              </p>
              {VISITS.map(({ to, label, Icon }) => <button key={to} onClick={() => void visit(to)} className="more-link w-full"><Icon className="w-5 h-5" />{label}</button>)}
              <button onClick={() => nav("design")} className="more-link w-full"><PaletteIcon className="w-5 h-5" />Customize</button>
              <button onClick={() => nav("settings")} className="more-link w-full"><GearIcon className="w-5 h-5" />Settings</button>
              <button onClick={signOut} className="more-link w-full text-flame"><LogoutIcon className="w-5 h-5" />Sign out</button>
            </div>
          </div>
        </header>
        <main className="px-4 lg:px-10 pt-6 lg:pt-8 pb-32 lg:pb-12 max-w-6xl">
          <BreakBanner />
          <Page />
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom">
        <div className="max-w-xl mx-auto m-3 bg-panel/90 backdrop-blur-xl border border-white/10 text-cream rounded-2xl shadow-xl shadow-black/50 grid grid-cols-5 p-1.5">
          {BOTTOM.map((id) => {
            const { Icon, short } = VIEWS[id];
            return (
              <button key={id} onClick={() => nav(id)} className={`nav-btn ${view === id ? "active" : ""}`}>
                <Icon /><span>{short}</span>
              </button>
            );
          })}
          <button onClick={() => setMore(true)} className={`nav-btn ${BOTTOM.includes(view) ? "" : "active"}`} aria-haspopup="dialog" aria-expanded={more}>
            <MoreIcon /><span>More</span>
          </button>
        </div>
      </nav>

      {more && <MorePanel view={view} owner={user.owner} onNav={nav} onVisit={(to) => void visit(to)} onSignOut={signOut} onClose={() => setMore(false)} />}
      {checkIn ? <CheckInModal onClose={() => setCheckIn(false)} /> : <NotifyPrompt />}
      {modal && <Modal key={modalKey} spec={modal} onClose={() => setModal(null)} />}
    </YearContext.Provider>
  );
}

/** Every page in a panel from the left, for screens without the sidebar. */
function MorePanel({ view, owner, onNav, onVisit, onSignOut, onClose }: { view: View; owner: boolean; onNav: (v: View) => void; onVisit: (to: Visit) => void; onSignOut: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref} className="more-panel" aria-label="All pages"
      onClose={() => { if (!ref.current?.open) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} // the dimmed area outside the panel
    >
      <div className="flex flex-col p-3">
        <div className="flex items-center justify-between pl-3 mb-2">
          <h2 className="font-serif text-xl">Menu</h2>
          <button type="button" onClick={onClose} className="tap p-2 rounded-lg hover:bg-white/10" aria-label="Close menu"><CloseIcon className="w-5 h-5" /></button>
        </div>
        <nav className="grid gap-1">
          {[...sideOf(owner), "settings" as const].map((id) => {
            const { side, Icon } = viewOf(id, owner);
            const Glyph = id === "settings" ? GearIcon : Icon;
            return (
              <button key={id} onClick={() => { onNav(id); onClose(); }} className={`more-link ${view === id ? "active" : ""}`} aria-current={view === id ? "page" : undefined}>
                <Glyph className="w-5 h-5" />{side}
              </button>
            );
          })}
          {VISITS.map(({ to, label, Icon }) => <button key={to} onClick={() => { onClose(); onVisit(to); }} className="more-link"><Icon className="w-5 h-5" />{label}</button>)}
        </nav>
        <button onClick={onSignOut} className="more-link text-flame mt-auto"><LogoutIcon className="w-5 h-5" />Sign out</button>
      </div>
    </dialog>
  );
}

// Supabase errors are plain objects that log as "{}"; pull out the useful fields.
function describeError(err: unknown) {
  const e = err as { message?: string; code?: string; details?: string; hint?: string } | null;
  return [e?.code, e?.message, e?.details, e?.hint].filter(Boolean).join(" · ") || String(err);
}

export function Splash() {
  const { loaded } = useLook();
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-night">
      {loaded && <span className="splash-logo"><Brand mark="text-4xl sm:text-5xl" /></span>}
    </div>
  );
}
