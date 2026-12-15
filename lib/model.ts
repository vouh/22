import type { Goal, Habit, State } from "./types";

export const DAY = 864e5;
export const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
export const QUOTES = [
  "A million is just 1,000 × 1,000. Win today's thousand.",
  "Discipline is choosing what you want most over what you want now.",
  "Small daily wins compound into a big year.",
  "You don't need more time. You need more focus.",
  "Sell before you're ready. Improve as you go.",
  "Your income grows to the size of the problems you solve.",
  "Consistency beats intensity.",
  "Make the plan. Work the plan. Adjust the plan.",
  "Spend less than you earn. Invest the difference. Repeat.",
  "Twenty-two is the year. Today is the day.",
];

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
export const money = (S: State, n: number) => (S.profile.currency || "$") + Math.round(n).toLocaleString();
export const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const dayList = (days: number[]) => (days.length === 7 ? "Every day" : days.map((d) => DAYS[d]).join(" "));

// ---------- state ----------
export const DEFAULT: State = {
  profile: { name: "", birthday: "2026-12-13", currency: "$", target: 1000000 },
  goals: [],
  habits: [],
  reminders: [],
  money: [],
  fired: {},
};

export function seed(): State {
  const g = uid();
  return {
    ...structuredClone(DEFAULT),
    goals: [
      {
        id: g, title: "Make my first million", category: "Money", why: "Freedom for me and my family.",
        target: 1000000, current: 0, unit: "$", deadline: "2027-12-13", createdAt: today(),
        steps: [
          "Write down exactly how the million will be made (which business / income streams)",
          "Track every coin in and out for 30 days",
          "Pick ONE main income stream and go all in",
          "Hit my first 1,000 month",
          "Hit my first 10,000 month",
          "Build a second income stream",
          "Invest at least 20% of everything I earn",
        ].map((text) => ({ id: uid(), text, done: false })),
      },
    ],
    habits: [
      { id: uid(), title: "Review my goals (5 min)", goalId: g, days: [0, 1, 2, 3, 4, 5, 6], time: "07:00", remind: true, treat: "My favourite coffee", every: 7, claimed: 0, log: {} },
      { id: uid(), title: "1 focused hour on my money project", goalId: g, days: [1, 2, 3, 4, 5, 6], time: "09:00", remind: true, treat: "Movie night", every: 7, claimed: 0, log: {} },
      { id: uid(), title: "Track today's money", goalId: g, days: [0, 1, 2, 3, 4, 5, 6], time: "21:00", remind: true, treat: "A guilt-free day off", every: 14, claimed: 0, log: {} },
    ],
  };
}

export const normalize = (d: Partial<State>): State => ({
  ...structuredClone(DEFAULT),
  ...d,
  profile: { ...DEFAULT.profile, ...d.profile },
});

export const isBackup = (d: unknown): d is State =>
  !!d && Array.isArray((d as State).goals) && Array.isArray((d as State).habits);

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
  if (+g.target > 0) return pct(+g.current || 0, +g.target);
  return pct(g.steps.filter((s) => s.done).length, g.steps.length);
}
