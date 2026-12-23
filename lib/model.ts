import type { Goal, Habit, Reminder, State } from "./types";

export const DAY = 864e5;
export const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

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
export const dow = (k: string) => fromKey(k).getDay();
export const fmtDate = (k: string) =>
  fromKey(k).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
export const nowHM = () => new Date().toTimeString().slice(0, 5);
export const CURRENCY = "KSh";
export const money = (_S: State, n: number) => `${n < 0 ? "−" : ""}${CURRENCY} ${Math.abs(Math.round(n)).toLocaleString()}`;
export const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const dayList = (days: number[]) => (days.length === 7 ? "Every day" : days.map((d) => DAYS[d]).join(" "));

// ---------- state ----------
export const DEFAULT: State = {
  profile: { name: "", birthday: today(), currency: "KSh", target: 1000000, timezone: "Africa/Nairobi" },
  goals: [],
  habits: [],
  reminders: [],
  money: [],
  categories: ["Money", "Business", "Health", "Learning", "Relationships", "Personal"],
  notifyEmails: [],
  fired: {},
};

export const normalize = (d: Partial<State>): State => ({
  ...structuredClone(DEFAULT),
  ...d,
  profile: { ...DEFAULT.profile, ...d.profile },
});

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
  for (const id of demoHabitIds) delete next.fired[`h:${id}`];
  return { state: next, changed: true };
}

// ---------- derived ----------
export function yearInfo(S: State) {
  const start = fromKey(S.profile.birthday);
  const end = new Date(start);
  end.setFullYear(start.getFullYear() + 1);
  const now = new Date();
  const total = Math.round((+end - +start) / DAY);
  const day = Math.min(total, Math.max(1, Math.floor((+now - +start) / DAY) + 1));
  const left = Math.max(0, Math.ceil((+end - +now) / DAY));
  return { day, total, left, pct: pct(+now - +start, +end - +start), end };
}

export const netWorth = (S: State) => S.money.reduce((t, m) => t + (m.type === "out" ? -m.amount : m.amount), 0);
export const scheduled = (h: Habit, k: string) => h.days.includes(dow(k));

export function streak(h: Habit) {
  let k = today();
  let s = 0;
  if (!h.log[k]) k = addDays(k, -1);
  for (let i = 0; i < 1000; i++) {
    if (scheduled(h, k)) {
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

export const remindersOn = (S: State, k: string) =>
  S.reminders.filter((r: Reminder) => r.enabled && (r.date ? r.date === k : r.days.includes(dow(k))));

export const goalsDueOn = (S: State, k: string) => S.goals.filter((g) => g.deadline === k);

export function dayScore(S: State, k: string) {
  const due = S.habits.filter((h) => scheduled(h, k));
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
  if (!perfectDay(S, k)) k = addDays(k, -1);
  for (let i = 0; i < 1000; i++) {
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
  const pad = dow(first);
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

export function goalProgress(g: Goal) {
  return pct(g.steps.filter((s) => s.done).length, g.steps.length);
}

const HABIT_COLORS = ["#FF9A1F", "#7DD3A8", "#7AB8FF", "#F472B6", "#C4B5FD", "#FBBF24", "#FB7185", "#34D399"];

export function habitColor(id: string) {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return HABIT_COLORS[n % HABIT_COLORS.length];
}

export function lastDays(n: number, end = today()) {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
}

export function habitRate(h: Habit, days: string[]) {
  const due = days.filter((k) => k <= today() && scheduled(h, k));
  const done = due.filter((k) => h.log[k]).length;
  return { due: due.length, done, pct: pct(done, due.length) };
}

export function bestStreak(h: Habit) {
  const start = Object.keys(h.log).sort()[0];
  if (!start) return 0;
  let k = start;
  let run = 0;
  let best = 0;
  const end = today();
  while (k <= end) {
    if (scheduled(h, k)) {
      if (h.log[k]) { run++; best = Math.max(best, run); }
      else run = 0;
    }
    k = addDays(k, 1);
  }
  return best;
}

export function rangeScore(S: State, days: string[]) {
  let due = 0;
  let done = 0;
  for (const k of days) {
    if (k > today()) continue;
    const score = dayScore(S, k);
    due += score.due;
    done += score.done;
  }
  return { due, done, pct: pct(done, due) };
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
  const goalsPct = goals.length ? goals.reduce((t, g) => t + goalProgress(g), 0) / goals.length : 0;
  let due = 0;
  let done = 0;
  for (const h of habits) {
    const rate = habitRate(h, days);
    due += rate.due;
    done += rate.done;
  }
  const best = habits.reduce((m, h) => Math.max(m, streak(h)), 0);
  return { goals, habits, goalsPct, habitPct: pct(done, due), due, done, streak: best };
}
