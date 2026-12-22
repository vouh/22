import type { Goal, Habit, State } from "./types";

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
  profile: { name: "", birthday: today(), currency: "KSh", target: 1000000 },
  goals: [],
  habits: [],
  reminders: [],
  money: [],
  categories: ["Money", "Business", "Health", "Learning", "Relationships", "Personal"],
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

export function goalProgress(g: Goal) {
  return pct(g.steps.filter((s) => s.done).length, g.steps.length);
}
