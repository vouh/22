import { addDays, daysBetween, fmtDate, repeats, yearInfo } from "./model";
import type { State } from "./types";

/** The longest break with an end date. One without an end date lasts until it is turned off. */
export const BREAK_MAX = 365;

/** Pauses every habit that isn't paused already, including ones added during the break. */
export function holdHabits(d: State, day: string) {
  for (const h of d.habits) if (!h.pausedAt) { h.pausedAt = day; h.pausedByBreak = true; }
}

/** Stops the plan on `day`. `until` is the first day back, or "" for as long as they like. */
export function startBreak(d: State, day: string, until: string) {
  d.profile.pausedAt = day;
  d.profile.pauseUntil = until;
  holdHabits(d, day);
}

/** Carries on from `day`: the 365 days, goal deadlines and coming habit dates move later by the length of the break. */
export function endBreak(d: State, day: string) {
  const from = d.profile.pausedAt;
  if (!from) return;
  const gone = (since: string) => Math.max(0, daysBetween(since > from ? since : from, day));
  d.profile.pausedDays += gone(from);
  d.profile.pausedAt = "";
  d.profile.pauseUntil = "";
  for (const g of d.goals) if (g.deadline && g.deadline >= from) g.deadline = addDays(g.deadline, gone(g.createdAt));
  for (const h of d.habits) {
    if (!h.pausedByBreak) continue;
    const since = h.pausedAt || from;
    delete h.pausedByBreak;
    h.pausedAt = "";
    const waiting = h.repeat === "once" ? h.start >= since && !h.log[h.start] : h.start > since;
    if (waiting) h.start = addDays(h.start, gone(since));
    if (h.end && h.end >= since) h.end = addDays(h.end, gone(since));
    // Days off neither count nor break a streak.
    for (let k = since; k < day; k = addDays(k, 1)) if (!h.log[k] && repeats(h, k)) h.skips[k] = true;
  }
}

export const breakOver = (S: State, day: string) => !!S.profile.pausedAt && !!S.profile.pauseUntil && day >= S.profile.pauseUntil;

/** The plan as it stands on `day`: a break whose end date has come is over. */
export function settle(S: State, day: string): State {
  if (!breakOver(S, day)) return S;
  const next = structuredClone(S);
  endBreak(next, next.profile.pauseUntil);
  return next;
}

/** Last day of the 365 now, and if a break of `days` more days were taken. */
export const endAfter = (S: State, days = 0) => fmtDate(addDays(yearInfo(S).endDay, days));
