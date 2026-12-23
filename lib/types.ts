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
  steps: Step[];
};

export type Habit = {
  id: string;
  title: string;
  goalId: string;
  days: number[];
  time: string;
  remind: boolean;
  treat: string;
  every: number;
  claimed: number;
  log: Record<string, boolean>;
};

export type Reminder = {
  id: string;
  title: string;
  time: string;
  date: string;
  days: number[];
  enabled: boolean;
};

export type MoneyEntry = { id: string; type: "in" | "out"; amount: number; note: string; date: string };

export type Profile = { name: string; birthday: string; currency: string; target: number; timezone: string };

export type State = {
  profile: Profile;
  goals: Goal[];
  habits: Habit[];
  reminders: Reminder[];
  money: MoneyEntry[];
  categories: string[];
  /** Where reminder emails are sent. Empty means no emails. */
  notifyEmails: string[];
  fired: Record<string, string>;
};

export type User = { id: string; email: string };

export type View = "today" | "calendar" | "results" | "goals" | "habits" | "reminders" | "money" | "settings";
