import { DEFAULT, shiftMonth } from "./model";
import type { State } from "./types";

/** "day" ends habit tracking, "soft" clears all progress too, "all" deletes the whole plan. Each one starts at day 1. */
export const RESET_KINDS = ["day", "soft", "all"] as const;
export type ResetKind = (typeof RESET_KINDS)[number];

/** Counted together, whichever kind: one in a calendar month, three in a calendar year. The database checks it too. */
export const RESETS_PER_YEAR = 3;
export type ResetRoom = {
  year: number;
  used: number;
  /** First day another reset is allowed, or "" when it is allowed now. */
  next: string;
  /** First day after a reset made today. */
  after: string;
};

/** What is left, given the days of earlier resets. */
export function resetRoom(days: string[], day: string): ResetRoom {
  const year = Number(day.slice(0, 4));
  const used = days.filter((d) => d.startsWith(`${year}-`)).length;
  const nextMonth = `${shiftMonth(day.slice(0, 7), 1)}-01`;
  const nextYear = `${year + 1}-01-01`;
  return {
    year, used,
    next: used >= RESETS_PER_YEAR ? nextYear : days.some((d) => d.slice(0, 7) === day.slice(0, 7)) ? nextMonth : "",
    after: used + 1 >= RESETS_PER_YEAR ? nextYear : nextMonth,
  };
}

/** The plan after a reset made on `day`. */
export function resetState(S: State, kind: ResetKind, day: string): State {
  if (kind === "all") {
    const { name, currency, timezone } = S.profile;
    return { ...structuredClone(DEFAULT), profile: { ...DEFAULT.profile, name, currency, timezone, birthday: day }, design: S.design };
  }
  const next = structuredClone(S);
  Object.assign(next.profile, { birthday: day, pausedAt: "", pauseUntil: "", pausedDays: 0 }); // a break ends too
  for (const h of next.habits) {
    const past = h.repeat === "once" && !!h.start && h.start < day;
    Object.assign(h, { log: {}, misses: {}, claimed: 0, skips: past ? { [h.start]: true } : {} });
    // Days before day 1 would otherwise count as missed.
    if (h.repeat !== "once" && h.start < day) h.start = day;
    if (h.pausedByBreak) { h.pausedAt = ""; delete h.pausedByBreak; }
    if (h.pausedAt) h.pausedAt = day;
  }
  if (kind === "soft") {
    for (const g of next.goals) {
      g.current = 0;
      for (const s of g.steps) s.done = false;
    }
    next.money = [];
  }
  return next;
}
