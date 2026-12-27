import type { Design } from "./design";

export type Step = { id: string; text: string; done: boolean };

export type Goal = {
  id: string;
  title: string;
  category: string;
  why: string;
  target: number;
  current: number;
  unit: string;
  deadline: string;
  createdAt: string;
  /** Linked habits use this colour unless they have their own. */
  color: string;
  steps: Step[];
  /** Progress follows the million tracker instead of steps or habits. */
  money?: boolean;
  paused?: boolean;
};

export type RepeatKind = "once" | "daily" | "weekly" | "interval" | "monthly";

/** When a habit happens. Dates are YYYY-MM-DD; empty means no limit. */
export type Rule = {
  repeat: RepeatKind;
  /** Weekdays for "weekly" (0 = Sunday). */
  days: number[];
  /** Gap in days for "interval", counted from `start`. */
  gapDays: number;
  /** Day of the month for "monthly"; short months use their last day. */
  monthDay: number;
  /** First day, or the date itself for "once". */
  start: string;
  end: string;
  /** HH:MM times on each of those days. Empty means any time, with no alerts. */
  times: string[];
  /** Minutes before each time to send an alert; 0 is on time. */
  alerts: number[];
};

export type Habit = {
  id: string;
  title: string;
  goalId: string;
  /** Empty means use the goal's colour. */
  color: string;
  /** Set while paused: nothing is due from this day on. */
  pausedAt: string;
  /** Paused along with its goal, so resuming the goal resumes it too. */
  pausedByGoal?: boolean;
  /** Paused by a break from the whole plan, so ending the break resumes it. */
  pausedByBreak?: boolean;
  treat: string;
  every: number;
  claimed: number;
  log: Record<string, boolean>;
  /** Days deliberately skipped. They neither count nor break a streak. */
  skips: Record<string, boolean>;
  /** Missed days kept from an earlier rule, so changing the rule can't hide them. */
  misses: Record<string, boolean>;
} & Rule;

/** Something to be reminded of that isn't a goal or a habit. Older ones can be linked to a habit, as an extra alarm for it. */
export type Reminder = {
  id: string;
  title: string;
  note: string;
  habitId: string;
  color: string;
  enabled: boolean;
} & Rule;

export type MoneyEntry = { id: string; type: "in" | "out" | "save"; amount: number; note: string; date: string };

/** birthday is day 1 of the 365: set when the account is created, and moved only by a reset (lib/reset.ts). */
export type Profile = { name: string; birthday: string; currency: string; target: number; timezone: string;
  /** First day of the break they are on, or "". */
  pausedAt: string;
  /** First day back, or "" for a break without an end date. */
  pauseUntil: string;
  /** Days of finished breaks, which the 365 days don't count. */
  pausedDays: number;
};

export type State = {
  profile: Profile;
  goals: Goal[];
  habits: Habit[];
  reminders: Reminder[];
  money: MoneyEntry[];
  categories: string[];
  /** Where reminder emails are sent. Empty means no emails. */
  notifyEmails: string[];
  design: Design;
};

export type User = {
  id: string;
  email: string;
  /** Name given when the account was added. */
  name: string;
  /** Can add, suspend and delete accounts. */
  owner: boolean;
  /** Can send reminders to other addresses, not only their own. */
  trusted: boolean;
  /** Still on a temporary password. */
  mustChange: boolean;
};

/** Someone else's account, as listed on the owner's People page. */
export type Account = { id: string; email: string; name: string; suspended: boolean };

export type View = "today" | "calendar" | "results" | "goals" | "habits" | "schedule" | "reminders" | "money" | "settings" | "design" | "people";
