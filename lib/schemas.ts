import { z } from "zod";
import { cleanDesign } from "./design";
import { LIMITS } from "./limits";
import { normalize, twoAlerts } from "./model";
import { RESET_KINDS } from "./reset";
import type { Rule, State } from "./types";

const trimmed = (max: number) => z.string().trim().max(max);
const id = z.string().trim().min(1).max(LIMITS.id).regex(/^[A-Za-z0-9_-]+$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const dayOrEmpty = z.union([day, z.literal("")]);
const time = z.string().regex(/^\d{2}:\d{2}$/);
const color = z.union([z.string().regex(/^#[0-9a-fA-F]{6}$/), z.literal("")]);
const dayFlags = z.record(day, z.boolean()).refine((v) => Object.keys(v).length <= 5000);

export const emailSchema = z.string().trim().toLowerCase().max(LIMITS.email).regex(/^\S+@\S+\.\S+$/);
export const PASSWORD_RULE = "Use a capital letter and a number, plus a special character if it's shorter than 12 characters. 6 to 72 characters.";
export const passwordSchema = z.string()
  .min(LIMITS.passwordMin)
  .max(LIMITS.passwordMax)
  .regex(/[A-Z]/)
  .regex(/[0-9]/)
  .refine((v) => v.length >= LIMITS.passwordLong || /[^A-Za-z0-9]/.test(v));
export const nameSchema = trimmed(LIMITS.name).min(1);
export const accessSchema = z.string().trim().regex(/^\d{4}$/);
export const otpSchema = z.string().trim().regex(/^\d{6,12}$/);

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  accepted: z.literal(true),
  token: z.string().trim().regex(/^[a-f0-9]{64}$/),
});
export const signupCheckSchema = z.object({
  email: emailSchema,
  code: otpSchema,
});

export const signInSchema = z.object({
  email: emailSchema.optional(),
  access: accessSchema.optional(),
  password: z.string().min(1).max(LIMITS.passwordMax),
}).refine((v) => !!v.email || !!v.access);

export const emailOnlySchema = z.object({ email: emailSchema });
export const passwordOnlySchema = z.object({ password: passwordSchema });
export const accessRequestSchema = z.object({
  code: accessSchema,
  hero: z.union([z.string().regex(/^[a-z0-9]{0,20}$/), z.literal("")]).optional(),
});
export const accountCreateSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export const accountPatchSchema = z.union([
  z.object({ id: z.string().uuid(), suspended: z.boolean() }),
  z.object({ id: z.string().uuid(), password: passwordSchema }),
]);
export const accountDeleteSchema = z.object({ id: z.string().uuid() });
export const resetSchema = z.object({ kind: z.enum(RESET_KINDS), code: accessSchema });
export const heroSchema = z.object({
  image: z.string().max(LIMITS.heroChars).regex(/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/),
});

/** The server sends to this address, so only the browsers' own push services are accepted. */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;
const pushEndpoint = z.string().max(2000).refine((v) => {
  try {
    const url = new URL(v);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && PUSH_HOSTS.test(url.hostname);
  } catch { return false; }
});
export const pushEndpointSchema = z.object({ endpoint: pushEndpoint });
export const pushDeviceSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}=*$/), auth: z.string().regex(/^[A-Za-z0-9_-]{16,40}=*$/) }),
  test: z.boolean().optional(),
});

const stepSchema = z.object({
  id,
  text: trimmed(LIMITS.step),
  done: z.boolean(),
});

const goalSchema = z.object({
  id,
  title: trimmed(LIMITS.title),
  category: trimmed(LIMITS.category),
  why: trimmed(LIMITS.why),
  target: z.number().finite().min(0).max(LIMITS.amount),
  current: z.number().finite().min(0).max(LIMITS.amount),
  unit: trimmed(20),
  deadline: dayOrEmpty,
  createdAt: day,
  color,
  steps: z.array(stepSchema).max(LIMITS.steps),
  money: z.boolean().optional(),
  paused: z.boolean().optional(),
});

const ruleFields = {
  repeat: z.enum(["once", "daily", "weekly", "interval", "monthly"]),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  gapDays: z.number().int().min(1).max(365),
  monthDay: z.number().int().min(1).max(31),
  start: dayOrEmpty,
  end: dayOrEmpty,
  times: z.array(time).max(12),
  alerts: z.array(z.number().int().min(0).max(1440)).max(2),
};

const habitSchema = z.object({
  id,
  title: trimmed(LIMITS.title),
  goalId: z.union([id, z.literal("")]),
  color,
  pausedAt: dayOrEmpty,
  pausedByGoal: z.boolean().optional(),
  pausedByBreak: z.boolean().optional(),
  treat: trimmed(LIMITS.treat),
  every: z.number().int().min(1).max(365),
  claimed: z.number().int().min(0).max(100_000),
  log: dayFlags,
  skips: dayFlags,
  misses: dayFlags,
  ...ruleFields,
});

const reminderSchema = z.object({
  id,
  title: trimmed(LIMITS.title),
  note: trimmed(LIMITS.note),
  habitId: z.union([id, z.literal("")]),
  color,
  enabled: z.boolean(),
  ...ruleFields,
});

const moneySchema = z.object({
  id,
  type: z.enum(["in", "out", "save"]),
  amount: z.number().finite().positive().max(LIMITS.amount),
  note: trimmed(LIMITS.note),
  date: day,
});

export const stateSchema = z.object({
  profile: z.object({
    name: trimmed(LIMITS.name),
    birthday: day,
    currency: trimmed(8).min(1),
    target: z.number().finite().positive().max(LIMITS.amount),
    timezone: z.string().trim().min(1).max(LIMITS.timezone).regex(/^[A-Za-z0-9_+\-/]+$/),
    pausedAt: dayOrEmpty,
    pauseUntil: dayOrEmpty,
    pausedDays: z.number().int().min(0).max(100_000),
  }),
  goals: z.array(goalSchema).max(LIMITS.goals),
  habits: z.array(habitSchema).max(LIMITS.habits),
  reminders: z.array(reminderSchema).max(LIMITS.reminders),
  money: z.array(moneySchema).max(LIMITS.money),
  categories: z.array(trimmed(LIMITS.category).min(1)).max(LIMITS.categories),
  notifyEmails: z.array(emailSchema).max(LIMITS.emails),
  design: z.unknown().transform((v) => cleanDesign(v)),
});

const clip = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const dayOk = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const num = (value: unknown, fallback: number) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const hex = (value: unknown) => (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "");
const clock = (value: unknown) => {
  if (typeof value !== "string") return "";
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? `${String(hour).padStart(2, "0")}:${match[2]}` : "";
};

function dayMap(value: unknown) {
  const out: Record<string, boolean> = {};
  if (!value || typeof value !== "object") return out;
  for (const [key, on] of Object.entries(value as Record<string, unknown>)) {
    if (dayOk(key) && on === true) out[key] = true;
  }
  return out;
}

const alerts = (value: unknown) =>
  twoAlerts((Array.isArray(value) ? value : []).map((n) => Math.round(num(n, -1))).filter((n) => n >= 0 && n <= 1440));
const weekdays = (value: unknown) =>
  [...new Set((Array.isArray(value) ? value : []).map((n) => Math.round(num(n, -1))).filter((n) => n >= 0 && n <= 6))].slice(0, 7);

const clampRule = (h: Rule): Rule => ({
  repeat: h.repeat === "once" || h.repeat === "daily" || h.repeat === "weekly" || h.repeat === "interval" || h.repeat === "monthly" ? h.repeat : "daily",
  days: weekdays(h.days).length ? weekdays(h.days) : [0, 1, 2, 3, 4, 5, 6],
  gapDays: Math.min(365, Math.max(1, Math.round(num(h.gapDays, 2)))),
  monthDay: Math.min(31, Math.max(1, Math.round(num(h.monthDay, 1)))),
  start: dayOk(h.start) ? h.start : "",
  end: dayOk(h.end) ? h.end : "",
  times: (Array.isArray(h.times) ? h.times : []).map(clock).filter(Boolean).slice(0, 12),
  alerts: alerts(h.alerts),
});

/** Shorten text and fill older gaps, then reject anything else outside the limits. */
function clampState(state: State): State {
  return {
    ...state,
    profile: {
      ...state.profile,
      name: clip(state.profile.name, LIMITS.name),
      birthday: dayOk(state.profile.birthday) ? state.profile.birthday : state.profile.birthday,
      currency: clip(state.profile.currency, 8) || "KSh",
      target: num(state.profile.target, 1_000_000),
      timezone: clip(state.profile.timezone, LIMITS.timezone) || "Africa/Nairobi",
    },
    goals: (Array.isArray(state.goals) ? state.goals : []).map((g) => ({
      ...g,
      title: clip(g.title, LIMITS.title),
      category: clip(g.category, LIMITS.category),
      why: clip(g.why, LIMITS.why),
      target: Math.max(0, num(g.target, 0)),
      current: Math.max(0, num(g.current, 0)),
      unit: clip(g.unit, 20),
      deadline: dayOk(g.deadline) ? g.deadline : "",
      createdAt: dayOk(g.createdAt) ? g.createdAt : dayOk(g.deadline) ? g.deadline : state.profile.birthday,
      color: hex(g.color),
      steps: (Array.isArray(g.steps) ? g.steps : []).slice(0, LIMITS.steps).map((s, i) => ({
        id: typeof s?.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(s.id) ? s.id : `step${i + 1}`,
        text: clip(s?.text, LIMITS.step),
        done: !!s?.done,
      })),
    })),
    habits: (Array.isArray(state.habits) ? state.habits : []).map((h) => ({
      ...h,
      title: clip(h.title, LIMITS.title),
      goalId: typeof h.goalId === "string" ? h.goalId : "",
      color: hex(h.color),
      pausedAt: dayOk(h.pausedAt) ? h.pausedAt : "",
      treat: clip(h.treat, LIMITS.treat),
      every: Math.min(365, Math.max(1, Math.round(num(h.every, 7)))),
      claimed: Math.max(0, Math.round(num(h.claimed, 0))),
      log: dayMap(h.log),
      skips: dayMap(h.skips),
      misses: dayMap(h.misses),
      ...clampRule(h),
    })),
    reminders: (Array.isArray(state.reminders) ? state.reminders : []).map((r) => ({
      ...r,
      title: clip(r.title, LIMITS.title),
      note: clip(r.note, LIMITS.note),
      habitId: typeof r.habitId === "string" ? r.habitId : "",
      color: hex(r.color) || "#ff9a1f",
      ...clampRule(r),
      enabled: r.enabled !== false,
    })),
    money: (Array.isArray(state.money) ? state.money : []).flatMap((m) => {
      const amount = Math.abs(num(m.amount, 0));
      if (!(amount > 0) || !dayOk(m.date) || (m.type !== "in" && m.type !== "out" && m.type !== "save")) return [];
      return [{ ...m, amount, note: clip(m.note, LIMITS.note), date: m.date }];
    }),
    categories: (Array.isArray(state.categories) ? state.categories : []).map((c) => clip(c, LIMITS.category)).filter(Boolean).slice(0, LIMITS.categories),
    notifyEmails: (Array.isArray(state.notifyEmails) ? state.notifyEmails : []).flatMap((email) => {
      const parsed = emailSchema.safeParse(email);
      return parsed.success ? [parsed.data] : [];
    }).slice(0, LIMITS.emails),
  };
}

/** Fill older records, then reject anything outside the limits. */
export function checkedState(raw: unknown): State | null {
  try {
    const parsed = stateSchema.safeParse(clampState(normalize((raw && typeof raw === "object" ? raw : {}) as Partial<State>)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "validation_failed";
}
