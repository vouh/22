import { cleanDesign, NO_DESIGN } from "./design";
import type { Goal, Habit, Reminder, Rule, State } from "./types";

export const DAY = 864e5;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Weekdays in display order; weeks start on Monday. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, name: DAY_NAMES[d] }));

// ---------- helpers ----------
export const uid = () => Math.random().toString(36).slice(2, 10);
export const keyOf = (d = new Date()) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
export const today = () => keyOf();
export const fromKey = (k: string) => new Date(k + "T00:00");
export const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
export const daysBetween = (a: string, b: string) => Math.round((+fromKey(b) - +fromKey(a)) / DAY);
export const dow = (k: string) => fromKey(k).getDay();
export const fmtDate = (k: string) =>
  fromKey(k).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
export const nowHM = () => new Date().toTimeString().slice(0, 5);
export const CURRENCY = "KSh";
export const money = (_S: State, n: number) => `${n < 0 ? "−" : ""}${CURRENCY} ${Math.abs(Math.round(n)).toLocaleString()}`;
export const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const dayList = (days: number[]) => (days.length === 7 ? "Every day" : WEEK.filter((w) => days.includes(w.d)).map((w) => w.name).join(", "));
export const weekStart = (k: string) => addDays(k, -((dow(k) + 6) % 7));

// ---------- colours ----------
/** 60 distinct colours: hues step by the golden angle so neighbours never look alike. */
export const COLORS = Array.from({ length: 60 }, (_, i) => hslHex((28 + i * 137.508) % 360, [82, 62, 72][i % 3], [58, 66, 48][Math.floor(i / 3) % 3]));

function hslHex(h: number, s: number, l: number) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** A habit's own colour, else its goal's, else a distinct one. */
export const colorOf = (S: State, h: Habit) =>
  h.color || S.goals.find((g) => g.id === h.goalId)?.color || COLORS[Math.max(0, S.habits.findIndex((x) => x.id === h.id)) % COLORS.length];

// ---------- state ----------
/** Default alerts: 30 minutes before, and on time. */
export const ALERTS = [30, 0];

/** At most two alerts for each time, to keep emails down: one before it (the earliest), and one on time. */
export function twoAlerts(alerts: number[]) {
  const before = Math.max(0, ...alerts);
  return [...(before ? [before] : []), ...(alerts.includes(0) ? [0] : [])];
}

export const DEFAULT: State = {
  profile: { name: "", birthday: today(), currency: "KSh", target: 1000000, timezone: "Africa/Nairobi", pausedAt: "", pauseUntil: "", pausedDays: 0 },
  goals: [],
  habits: [],
  reminders: [],
  money: [],
  categories: ["Money", "Business", "Health", "Learning", "Relationships", "Personal"],
  notifyEmails: [],
  design: NO_DESIGN,
};

export const normalize = (d: Partial<State>): State => {
  const S: State = { ...structuredClone(DEFAULT), ...d, profile: { ...DEFAULT.profile, ...d.profile } };
  // Records saved before repeat rules, alerts and colours existed get matching defaults.
  const habits = S.habits.map(fillHabit).map((h) => ({ ...h, alerts: twoAlerts(h.alerts) }));
  const goals = S.goals.map((g, i) => ({ ...g, color: g.color || COLORS[i % COLORS.length] }));
  const reminders = S.reminders.map(fillReminder).map((r) => ({ ...r, alerts: twoAlerts(r.alerts) }));
  return { ...S, goals, habits, reminders, design: cleanDesign(S.design) };
};

export const NEW_RULE: Rule = { repeat: "daily", days: [0, 1, 2, 3, 4, 5, 6], gapDays: 2, monthDay: 1, start: "", end: "", times: [], alerts: ALERTS };

/** Older habits had one `time`, a weekday list and a `remind` switch. */
function fillHabit(raw: Partial<Habit> & { time?: string; remind?: boolean }): Habit {
  const { time, remind, ...h } = raw;
  return {
    id: uid(), title: "", goalId: "", color: "", pausedAt: "", treat: "", every: 7, claimed: 0, log: {}, skips: {}, misses: {},
    ...structuredClone(NEW_RULE),
    repeat: !h.days || h.days.length === 7 ? "daily" : "weekly",
    times: time ? [time] : [],
    alerts: remind === false ? [] : [...ALERTS],
    ...h,
  };
}

/** Older reminders had one `time`, and either a `date` or a weekday list. */
function fillReminder(raw: Partial<Reminder> & { time?: string; date?: string }): Reminder {
  const { time, date, ...r } = raw;
  return {
    id: uid(), title: "", note: "", habitId: "", enabled: true,
    ...structuredClone(NEW_RULE),
    repeat: date ? "once" : !r.days || r.days.length === 7 ? "daily" : "weekly",
    start: date || "",
    times: time ? [time] : [],
    ...r,
    color: r.color || "#FF9A1F",
  };
}

/** Remove the exact starter-plan records shipped by the old demo seed. */
export function removeDemoData(state: State): { state: State; changed: boolean } {
  const next = structuredClone(state);
  const demoGoalIds = new Set(next.goals
    .filter((goal) => goal.title === "Make my first million" && goal.steps.some((step) => step.text === "Write down exactly how the million will be made (which business / income streams)"))
    .map((goal) => goal.id));
  if (!demoGoalIds.size) return { state: next, changed: false };
  const demoHabitIds = new Set(next.habits
    .filter((habit) => demoGoalIds.has(habit.goalId) && ["Review my goals (5 min)", "1 focused hour on my money project", "Track today's money"].includes(habit.title))
    .map((habit) => habit.id));
  next.goals = next.goals.filter((goal) => !demoGoalIds.has(goal.id));
  next.habits = next.habits.filter((habit) => !demoHabitIds.has(habit.id));
  return { state: next, changed: true };
}

// ---------- derived ----------
/** Today, or the day the plan stopped while on a break. */
export const planDay = (S: State) => S.profile.pausedAt || today();

export function yearInfo(S: State) {
  const start = fromKey(S.profile.birthday);
  const end = new Date(start);
  end.setFullYear(start.getFullYear() + 1);
  const total = Math.round((+end - +start) / DAY);
  const { birthday, pausedAt, pauseUntil, pausedDays } = S.profile;
  // Days of a break aren't counted: the day stands still, and the end moves later.
  const past = daysBetween(birthday, planDay(S)) - pausedDays;
  const away = pausedAt ? Math.max(0, daysBetween(pausedAt, pauseUntil || today())) : 0;
  const endDay = addDays(keyOf(end), pausedDays + away);
  return { day: Math.min(total, Math.max(1, past + 1)), total, left: Math.min(total, Math.max(0, total - past)), pct: pct(past, total), endDay };
}

/** Savings are money set aside, so they don't change what was earned or spent. */
export function moneyTotals(S: State, prefix = "") {
  const sum = (type: "in" | "out" | "save") => S.money.reduce((t, m) => (m.type === type && m.date.startsWith(prefix) ? t + m.amount : t), 0);
  const earned = sum("in");
  const spent = sum("out");
  return { earned, spent, saved: sum("save"), net: earned - spent };
}
export const targetOf = (S: State) => +S.profile.target || 1000000;

// ---------- repeating ----------
/** Whether the rule lands on this day, even if that day was skipped. */
export function repeats(h: Rule & { pausedAt?: string }, k: string) {
  if ((h.start && k < h.start) || (h.end && k > h.end) || (h.pausedAt && k >= h.pausedAt)) return false;
  switch (h.repeat) {
    case "once": return k === h.start;
    case "weekly": return h.days.includes(dow(k));
    case "interval": {
      const gap = Math.round((+fromKey(k) - +fromKey(h.start || "2026-01-01")) / DAY);
      return gap % Math.max(1, h.gapDays) === 0;
    }
    case "monthly": {
      const d = fromKey(k);
      return d.getDate() === Math.min(h.monthDay, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
    }
    default: return true;
  }
}

/** Why a habit isn't due on a day, for lists that show it anyway. */
export function notDueReason(h: Habit, k: string) {
  if (h.pausedAt && k >= h.pausedAt) return "Paused";
  if (h.repeat === "once") return h.start ? `Once on ${fmtDate(h.start)}` : "No date picked";
  if (h.start && k < h.start) return `Starts ${fmtDate(h.start)}`;
  if (h.end && k > h.end) return `Ended ${fmtDate(h.end)}`;
  if (h.repeat === "weekly" && !h.days.length) return "No days picked";
  return ruleText({ ...h, times: [], end: "" }).replace(" · any time", "");
}

/** The next day a habit is due, from today; "" when its repeat never lands again. */
export function nextDue(h: Habit) {
  const k0 = today();
  if (h.repeat === "once") return h.start >= k0 && !h.skips[h.start] ? h.start : "";
  // Two years covers the longest gap between repeats, counted from a future start.
  const from = h.start > k0 ? h.start : k0;
  for (let i = 0; i < 731; i++) {
    const k = addDays(from, i);
    if (h.end && k > h.end) return "";
    if (scheduled(h, k)) return k;
  }
  return "";
}

/** The next time a reminder comes up, from this minute; null when it never will again. */
export function nextReminder(r: Rule): { day: string; time: string } | null {
  const k0 = today();
  const now = nowHM();
  const from = r.start > k0 ? r.start : k0;
  for (let i = 0; i < (r.repeat === "once" ? 1 : 731); i++) {
    const day = addDays(from, i);
    if (r.end && day > r.end) return null;
    if (!repeats(r, day)) continue;
    const time = [...r.times].sort().find((t) => day > k0 || t >= now);
    if (time) return { day, time };
  }
  return null;
}

/** Due that day: the rule lands on it and it wasn't skipped. */
export const scheduled = (h: Habit, k: string) => !h.skips[k] && repeats(h, k);

/** Days that count in every stat: due days, plus days done or missed under an earlier rule. */
export const counts = (h: Habit, k: string) => !!h.log[k] || !!h.misses[k] || scheduled(h, k);

/** Earliest day a habit has anything to count. */
const firstDay = (h: Habit) => {
  const logged = Object.keys(h.log).sort()[0];
  return logged && logged < h.start ? logged : h.start;
};

/**
 * Changes when a habit repeats without rewriting its past: days the new rule
 * would add before today are skipped, and misses it would drop are kept.
 */
export function applyRule(h: Habit, rule: Rule, paused = false) {
  const before = { ...h };
  const k0 = today();
  // Something already done today still counts, so that pause starts tomorrow.
  Object.assign(h, rule, { pausedAt: paused ? h.pausedAt || (h.log[k0] ? addDays(k0, 1) : k0) : "" });
  if (!paused) { delete h.pausedByGoal; delete h.pausedByBreak; }
  for (let i = 1; i <= 400; i++) {
    const k = addDays(k0, -i);
    if (h.start && k < h.start) break;
    if (h.log[k] || h.skips[k] || h.misses[k]) continue;
    if (repeats(h, k) && !repeats(before, k)) h.skips[k] = true;
    else if (!repeats(h, k) && repeats(before, k)) h.misses[k] = true;
  }
}

/** Paused days neither count nor break the streak, during the pause and after resuming. */
export const pauseHabit = (h: Habit, paused: boolean) => applyRule(h, { ...h }, paused);

/** Pauses a goal's active habits; resuming leaves habits that were paused on their own. */
export function pauseGoal(d: State, id: string, paused: boolean) {
  const goal = d.goals.find((g) => g.id === id);
  if (!goal) return;
  goal.paused = paused;
  for (const h of d.habits) {
    if (h.goalId !== id) continue;
    if (paused && (!h.pausedAt || h.pausedByBreak)) { pauseHabit(h, true); h.pausedByGoal = true; delete h.pausedByBreak; }
    else if (!paused && h.pausedByGoal) pauseHabit(h, false);
  }
}

export function ruleText(h: Rule) {
  const when = {
    once: h.start ? `Once on ${fmtDate(h.start)}` : "Once",
    daily: "Every day",
    weekly: dayList(h.days),
    interval: h.gapDays === 1 ? "Every day" : `Every ${h.gapDays} days`,
    monthly: `Monthly on day ${h.monthDay}`,
  }[h.repeat];
  return [when, h.times.join(", ") || "any time", h.end && h.repeat !== "once" ? `until ${fmtDate(h.end)}` : ""].filter(Boolean).join(" · ");
}

/** Done against the habit's own target this week, or this month when it repeats less than weekly. */
export function periodProgress(h: Habit, k = today()) {
  const monthly = h.repeat === "monthly" || (h.repeat === "interval" && h.gapDays > 7);
  const first = monthly ? k.slice(0, 8) + "01" : weekStart(k);
  let due = 0;
  let done = 0;
  for (let d = first, i = 0; monthly ? d.slice(0, 7) === k.slice(0, 7) : i < 7; d = addDays(d, 1), i++) {
    if (!counts(h, d)) continue;
    due++;
    if (h.log[d]) done++;
  }
  return { due, done, pct: pct(done, due), label: due ? `${done}/${due} this ${monthly ? "month" : "week"}` : "" };
}

/** Scheduled times done in a row. Days off never break it: weekly habits count weeks, monthly ones months. */
export function streak(h: Habit) {
  let k = today();
  let s = 0;
  const first = firstDay(h);
  if (!h.log[k]) k = addDays(k, -1);
  for (let i = 0; i < 1000 && k >= first; i++) {
    if (counts(h, k)) {
      if (h.log[k]) s++;
      else break;
    }
    k = addDays(k, -1);
  }
  return s;
}

export function treatInfo(h: Habit) {
  const done = Object.keys(h.log).length;
  const every = Math.max(1, +h.every || 7);
  const earned = Math.floor(done / every);
  return { done, every, available: Math.max(0, earned - (h.claimed || 0)), toNext: every - (done % every) };
}

// ---------- schedule ----------
export type Slot = {
  /** "h:<habit id>" or "r:<entry id>". */
  key: string;
  title: string;
  note?: string;
  time: string;
  color: string;
  alerts: number[];
  done: boolean;
  habit?: Habit;
  entry?: Reminder;
};

/** Everything planned on a day: habits at their own time plus schedule entries, earliest first. */
export function slotsOn(S: State, k: string): Slot[] {
  const slots: Slot[] = S.habits.filter((h) => counts(h, k)).flatMap((h) => (h.times.length ? h.times : [""]).map((time) => ({
    key: `h:${h.id}`, title: h.title, time, color: colorOf(S, h), alerts: h.alerts, done: !!h.log[k], habit: h,
  })));
  const { pausedAt, pauseUntil } = S.profile;
  for (const r of S.reminders) {
    if (!r.enabled || !repeats(r, k)) continue;
    if (pausedAt && k >= pausedAt && (!pauseUntil || k < pauseUntil)) continue; // on a break
    const habit = S.habits.find((h) => h.id === r.habitId);
    if (habit && (habit.skips[k] || (habit.pausedAt && k >= habit.pausedAt))) continue; // paused or skipped habits stay quiet
    for (const time of r.times) slots.push({
      key: `r:${r.id}`, title: r.title || habit?.title || "Reminder", note: r.note, time, color: habit ? colorOf(S, habit) : r.color,
      alerts: r.alerts, done: !!habit?.log[k], habit, entry: r,
    });
  }
  return slots.sort((a, b) => a.time.localeCompare(b.time));
}

export const toMinutes = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + (m || 0); };

/** A late check still sends the on-time alert within this many minutes. */
const GRACE_MIN = 45;
/** Early alerts are only useful near their moment; the email job runs every 5 minutes. */
const EARLY_GRACE_MIN = 9;

export type Alert = { key: string; day: string; before: number; slot: Slot };

/**
 * Alerts to send right now, given the local day and minutes since midnight.
 * Used by both the email job and browser notifications. An early alert lapses
 * quickly, so "in 30 minutes" never arrives when only 10 are left.
 */
export function dueAlerts(S: State, day: string, minutes: number): Alert[] {
  const out: Alert[] = [];
  // Neighbouring days matter around midnight: 00:10 has alerts at 23:40 the day before.
  for (const offset of [-1, 0, 1]) {
    const k = addDays(day, offset);
    for (const slot of slotsOn(S, k)) {
      if (!slot.time || slot.done) continue;
      const until = toMinutes(slot.time) + offset * 1440 - minutes; // minutes left before it starts
      const before = slot.alerts
        .filter((a) => until <= a)
        .sort((a, b) => a - b)[0];
      if (before === undefined || before - until > (before ? EARLY_GRACE_MIN : GRACE_MIN)) continue;
      // The time is part of the key, so moving something to later today alerts again.
      out.push({ key: `${slot.key}:${slot.time}:${before}`, day: k, before, slot });
    }
  }
  return out;
}

/** 45 is "45 min", 120 is "2 hr". */
export const leadText = (min: number) => (min >= 60 && min % 60 === 0 ? `${min / 60} hr` : `${min} min`);
export const alertLabel = (before: number) => (before ? `In ${leadText(before)}` : "Now");

export const goalsDueOn = (S: State, k: string) => S.goals.filter((g) => g.deadline === k);

export function dayScore(S: State, k: string) {
  const due = S.habits.filter((h) => counts(h, k));
  const done = due.filter((h) => h.log[k]).length;
  return { due: due.length, done, pct: pct(done, due.length) };
}

export function perfectDay(S: State, k: string) {
  const { due, done } = dayScore(S, k);
  return due > 0 && done === due;
}

/** Consecutive days where every scheduled habit was done. Today can still be open. */
export function perfectStreak(S: State) {
  let k = today();
  let s = 0;
  const first = S.habits.map(firstDay).sort()[0] ?? k;
  if (!perfectDay(S, k)) k = addDays(k, -1);
  for (let i = 0; i < 1000 && k >= first; i++) {
    const { due, done } = dayScore(S, k);
    if (due) {
      if (done === due) s++;
      else break;
    }
    k = addDays(k, -1);
  }
  return s;
}

export function monthGrid(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const pad = (dow(first) + 6) % 7;
  const lastDate = new Date(y, m, 0).getDate();
  const cells: { key: string; inMonth: boolean }[] = [];
  for (let i = pad; i > 0; i--) cells.push({ key: addDays(first, -i), inMonth: false });
  for (let d = 1; d <= lastDate; d++) cells.push({ key: `${ym}-${String(d).padStart(2, "0")}`, inMonth: true });
  while (cells.length % 7) cells.push({ key: addDays(cells[cells.length - 1].key, 1), inMonth: false });
  return cells;
}

export function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(ym: string) {
  return fromKey(`${ym}-01`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/** Plan steps done, or earnings for the money goal. Goals without steps use their habits, each measured against its own schedule. */
export function goalProgress(S: State, g: Goal) {
  if (g.money) return pct(moneyTotals(S).earned, targetOf(S));
  if (g.steps.length) return pct(g.steps.filter((s) => s.done).length, g.steps.length);
  const month = lastDays(30);
  const rates = S.habits.filter((h) => h.goalId === g.id).map((h) => habitRate(h, month)).filter((r) => r.due);
  return rates.length ? rates.reduce((t, r) => t + r.pct, 0) / rates.length : 0;
}

export function lastDays(n: number, end = today()) {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
}

export function habitRate(h: Habit, days: string[]) {
  // Today only counts once it's done; until then it is still open, not missed.
  const due = days.filter((k) => (k < today() || (k === today() && h.log[k])) && counts(h, k));
  const done = due.filter((k) => h.log[k]).length;
  return { due: due.length, done, pct: pct(done, due.length) };
}

/** Share of scheduled times done over the last 30 days. */
export function consistency(habits: Habit[]) {
  const r = rangeScore(habits, lastDays(30));
  return { ...r, label: r.due ? `${Math.round(r.pct)}%` : "–" };
}

export function bestStreak(h: Habit) {
  const start = Object.keys(h.log).sort()[0];
  if (!start) return 0;
  let k = start;
  let run = 0;
  let best = 0;
  const end = today();
  while (k <= end) {
    if (counts(h, k)) {
      if (h.log[k]) { run++; best = Math.max(best, run); }
      else run = 0;
    }
    k = addDays(k, 1);
  }
  return best;
}

/** Done against due over some days. Habits still open today aren't counted as missed. */
export function rangeScore(habits: Habit[], days: string[]) {
  let due = 0;
  let done = 0;
  for (const h of habits) { const r = habitRate(h, days); due += r.due; done += r.done; }
  return { due, done, pct: pct(done, due) };
}

/** This week's done against everything planned for the week. */
export function weekScore(S: State) {
  const monday = weekStart(today());
  const days = Array.from({ length: 7 }, (_, i) => dayScore(S, addDays(monday, i)));
  return { due: days.reduce((t, d) => t + d.due, 0), done: days.reduce((t, d) => t + d.done, 0) };
}

export function trackedCategories(S: State) {
  const extra = S.goals.map((g) => g.category).filter(Boolean);
  return [...new Set([...S.categories, ...extra])];
}

export function categoryProgress(S: State, category: string, days: string[]) {
  const goals = S.goals.filter((g) => (g.category || "") === category);
  const ids = new Set(goals.map((g) => g.id));
  const habits = category
    ? S.habits.filter((h) => ids.has(h.goalId))
    : S.habits.filter((h) => !h.goalId || !S.goals.some((g) => g.id === h.goalId));
  const goalsPct = goals.length ? goals.reduce((t, g) => t + goalProgress(S, g), 0) / goals.length : 0;
  const { due, done, pct: habitPct } = rangeScore(habits, days);
  const best = habits.reduce((m, h) => Math.max(m, streak(h)), 0);
  return { goals, habits, goalsPct, habitPct, due, done, streak: best };
}
