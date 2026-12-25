"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import { LIMITS } from "@/lib/limits";
import { ALERTS, applyRule, COLORS, CURRENCY, NEW_RULE, pauseHabit, ruleText, targetOf, today, uid, WEEK, yearInfo, type Slot } from "@/lib/model";
import type { Goal, Habit, MoneyEntry, Reminder, RepeatKind, Rule } from "@/lib/types";
import type { YearCtx } from "./YearContext";

type FieldProps = { label: string; name: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "name">;

export const Field = ({ label, name, ...input }: FieldProps) => (
  <label className="field">
    <span>{label}</span>
    <input className="input" name={name} {...input} />
  </label>
);

export const Area = ({ label, name, defaultValue = "", rows = 2, maxLength }: { label: string; name: string; defaultValue?: string; rows?: number; maxLength?: number }) => (
  <label className="field">
    <span>{label}</span>
    <textarea className="input" name={name} rows={rows} defaultValue={defaultValue} maxLength={maxLength} />
  </label>
);

export const DayPicker = ({ days = [0, 1, 2, 3, 4, 5, 6] }: { days?: number[] }) => (
  <div className="field">
    <span>Days</span>
    <div className="flex justify-between">
      {WEEK.map(({ d, name }) => (
        <label key={d} className="day-chip relative">
          <input type="checkbox" name="days" value={d} defaultChecked={days.includes(d)} aria-label={name} />
          <span>{name.slice(0, 2)}</span>
        </label>
      ))}
    </div>
  </div>
);

export const alertText = (alerts: number[]) =>
  alerts.length ? [...alerts].sort((a, b) => b - a).map((a) => (a ? `${a} min before` : "on time")).join(", ") : "No alerts";

const AlertPicker = ({ alerts = ALERTS }: { alerts?: number[] }) => (
  <fieldset className="field">
    <legend className="text-sm font-semibold text-muted/80 mb-1.5">Email and notify me</legend>
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {ALERTS.map((a) => (
        <label key={a} className="flex items-center gap-2">
          <input type="checkbox" name="alerts" value={a} className="w-5 h-5 accent-flame" defaultChecked={alerts.includes(a)} />
          {a ? `${a} min before` : "On time"}
        </label>
      ))}
    </div>
  </fieldset>
);

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const stepLines = (fd: FormData) => str(fd, "steps").split("\n").map((s) => s.trim()).filter(Boolean);

function mergeSteps(prev: Goal["steps"], lines: string[]): Goal["steps"] {
  const unused = [...prev];
  return lines.map((text) => {
    const same = unused.findIndex((s) => s.text === text);
    if (same >= 0) return unused.splice(same, 1)[0];
    const next = unused.shift();
    return next ? { ...next, text } : { id: uid(), text, done: false };
  });
}

export function goalForm(ctx: YearCtx, g?: Goal) {
  ctx.openModal({
    title: g ? "Edit goal" : "New goal",
    body: (
      <>
        <Field label="Goal" name="title" defaultValue={g?.title} maxLength={LIMITS.title} required placeholder="e.g. Launch my business" />
        <div className="grid grid-cols-2 gap-3">
          <label className="field">
            <span>Category</span>
            <select className="input" name="category" defaultValue={g?.category ?? ""}>
              <option value="">None</option>
              {[...new Set([...ctx.S.categories, ...(g?.category ? [g.category] : [])])].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <Field label="Deadline" name="deadline" type="date" defaultValue={g?.deadline || yearInfo(ctx.S).end.toLocaleDateString("en-CA")} />
        </div>
        <Field label="Colour (its habits use it too)" name="color" type="color" defaultValue={g?.color || COLORS[ctx.S.goals.length % COLORS.length]} />
        <Area label="Why does this matter?" name="why" defaultValue={g?.why} maxLength={LIMITS.why} />
        <Area label="Plan — one step per line" name="steps" rows={5} maxLength={LIMITS.steps * (LIMITS.step + 1)} defaultValue={g?.steps.map((s) => s.text).join("\n")} />
        {g && (
          <button type="button" onClick={() => deleteGoal(ctx, g)} className="btn-ghost btn-sm text-red-400">
            Delete goal
          </button>
        )}
      </>
    ),
    submit: (fd) => {
      const data = {
        title: str(fd, "title").slice(0, LIMITS.title), category: str(fd, "category").slice(0, LIMITS.category), deadline: str(fd, "deadline"), why: str(fd, "why").slice(0, LIMITS.why), color: str(fd, "color"),
      };
      if (!data.title) { ctx.toast("Give the goal a name."); return false; }
      if (!g && ctx.S.goals.length >= LIMITS.goals) { ctx.toast("You already have the most goals this plan can hold."); return false; }
      if (data.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(data.deadline)) { ctx.toast("Pick a real deadline."); return false; }
      if (data.color && !/^#[0-9a-fA-F]{6}$/.test(data.color)) { ctx.toast("Pick a colour."); return false; }
      const lines = stepLines(fd).slice(0, LIMITS.steps).map((line) => line.slice(0, LIMITS.step));
      if (g) {
        const found = ctx.S.goals.some((x) => x.id === g.id);
        if (!found) { ctx.toast("That goal is no longer here."); return false; }
        ctx.update((d) => {
          const goal = d.goals.find((x) => x.id === g.id);
          if (!goal) return;
          Object.assign(goal, data);
          goal.steps = mergeSteps(goal.steps, lines);
        });
        if (!ctx.openGoals.has(g.id)) ctx.toggleGoal(g.id);
        ctx.toast("Goal updated.");
        return;
      }
      const steps = lines.map((text) => ({ id: uid(), text, done: false }));
      const ng: Goal = { id: uid(), createdAt: today(), steps, unit: "", current: 0, target: 0, ...data };
      ctx.update((d) => { d.goals.push(ng); });
      if (!ctx.openGoals.has(ng.id)) ctx.toggleGoal(ng.id);
      ctx.toast("Goal added. Now go get it.");
    },
  });
}

export function habitForm(ctx: YearCtx, h?: Habit, goalId = "") {
  ctx.openModal({
    title: h ? "Edit habit" : "New habit",
    body: (
      <>
        <Field label="Habit" name="title" defaultValue={h?.title} maxLength={LIMITS.title} required placeholder="e.g. Read 10 pages" />
        <label className="field">
          <span>Supports goal</span>
          <select className="input" name="goalId" defaultValue={h?.goalId ?? goalId}>
            <option value="">— none —</option>
            {ctx.S.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3 items-end">
          <Field label="Own colour" name="color" type="color" defaultValue={h?.color || "#ff9a1f"} />
          <label className="flex items-center gap-2 pb-3 font-semibold text-sm">
            <input type="checkbox" name="inherit" className="w-5 h-5 accent-flame" defaultChecked={!h?.color} /> Use goal&apos;s colour
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2"><Field label="Treat 🎁" name="treat" defaultValue={h?.treat} maxLength={LIMITS.treat} placeholder="e.g. Pizza night" /></div>
          <Field label="Every N check-ins" name="every" type="number" min={1} max={365} defaultValue={h?.every || 7} />
        </div>
        {h && (
          <button type="button" onClick={() => deleteHabit(ctx, h)} className="btn-ghost btn-sm text-red-400">
            Delete habit
          </button>
        )}
      </>
    ),
    okLabel: h ? "Save" : "Next: repeat",
    submit: (fd) => {
      const data = {
        title: str(fd, "title").slice(0, LIMITS.title), goalId: str(fd, "goalId"), color: fd.get("inherit") ? "" : str(fd, "color"),
        treat: str(fd, "treat").slice(0, LIMITS.treat), every: Math.min(365, Math.max(1, +str(fd, "every") || 7)),
      };
      if (!data.title) { ctx.toast("Give the habit a name."); return false; }
      if (!h && ctx.S.habits.length >= LIMITS.habits) { ctx.toast("You already have the most habits this plan can hold."); return false; }
      if (data.color && !/^#[0-9a-fA-F]{6}$/.test(data.color)) { ctx.toast("Pick a colour."); return false; }
      if (h) { ctx.update((d) => { Object.assign(d.habits.find((x) => x.id === h.id)!, data); }); return; }
      const nh: Habit = { ...structuredClone(NEW_RULE), id: uid(), claimed: 0, log: {}, skips: {}, misses: {}, pausedAt: "", start: today(), times: ["08:00"], ...data };
      ctx.update((d) => { d.habits.push(nh); });
      repeatForm(ctx, nh);
      return false; // the repeat window has replaced this one
    },
  });
}

const REPEATS: [RepeatKind, string][] = [["daily", "Every day"], ["weekly", "Days of the week"], ["interval", "Every few days"], ["monthly", "Monthly"], ["once", "Once"]];

const readRule = (fd: FormData, h: Habit): Rule => ({
  repeat: (str(fd, "repeat") || "daily") as RepeatKind,
  // Fields hidden for this kind of repeat keep their earlier value.
  days: fd.get("repeat") === "weekly" ? fd.getAll("days").map(Number) : h.days,
  gapDays: Math.min(365, Math.max(1, Math.round(+str(fd, "gapDays")) || h.gapDays)),
  monthDay: Math.min(31, Math.max(1, Math.round(+str(fd, "monthDay")) || h.monthDay)),
  start: str(fd, "start"), end: str(fd, "end"),
  times: [...new Set(fd.getAll("times").map(String).filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort().slice(0, 12),
  alerts: fd.getAll("alerts").map(Number).filter((n) => n === 0 || n === 15 || n === 30),
});

function RepeatFields({ h }: { h: Habit }) {
  const root = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState(h.repeat);
  const [times, setTimes] = useState(() => h.times.map((t) => ({ id: uid(), t })));
  const [preview, setPreview] = useState(() => ruleText(h));
  // Read after React has applied the change, so added and removed fields count.
  const refresh = () => setTimeout(() => {
    const form = root.current?.closest("form");
    if (form) setPreview(ruleText(readRule(new FormData(form), h)));
  });
  return (
    <div ref={root} onChange={refresh} className="space-y-4">
      <p className="font-medium">{h.title}</p>
      <fieldset>
        <legend className="text-sm font-semibold text-muted/80 mb-1.5">Repeat</legend>
        <div className="flex flex-wrap gap-2">
          {REPEATS.map(([id, label]) => (
            <label key={id} className="pill">
              <input type="radio" name="repeat" value={id} checked={kind === id} onChange={() => setKind(id)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "weekly" && <DayPicker days={h.days} />}
      {kind === "interval" && <Field label="Repeat every how many days?" name="gapDays" type="number" min={1} max={365} defaultValue={h.gapDays} required />}
      {kind === "monthly" && <Field label="Day of the month" name="monthDay" type="number" min={1} max={31} defaultValue={h.monthDay} required />}
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === "once" ? "Date" : "Starts"} name="start" type="date" defaultValue={h.start} required={kind === "once" || kind === "interval"} />
        {kind !== "once" && <Field label="Ends (optional)" name="end" type="date" defaultValue={h.end} />}
      </div>
      <div className="field">
        <span>Times</span>
        <div className="space-y-2">
          {times.map(({ id, t }, i) => (
            <div key={id} className="flex gap-2">
              <input className="input" type="time" name="times" defaultValue={t} aria-label={`Time ${i + 1}`} />
              <button type="button" onClick={() => { setTimes((x) => x.filter((y) => y.id !== id)); refresh(); }} className="px-3 text-muted/60 hover:text-red-400" aria-label={`Remove time ${i + 1}`}>✕</button>
            </div>
          ))}
          <button type="button" onClick={() => { setTimes((x) => [...x, { id: uid(), t: "08:00" }]); refresh(); }} className="quiet-link">+ Add a time</button>
          {!times.length && <p className="text-xs text-muted/70">No time set: it shows as any time and sends no alerts.</p>}
        </div>
      </div>
      <AlertPicker alerts={h.alerts} />
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="paused" className="w-5 h-5 accent-flame" defaultChecked={!!h.pausedAt} /> Pause this habit
      </label>
      <p className="text-sm text-flame" aria-live="polite">{preview}</p>
    </div>
  );
}

export function repeatForm(ctx: YearCtx, h: Habit) {
  ctx.openModal({
    title: "Repeat",
    body: <RepeatFields h={h} />,
    submit: (fd) => {
      const rule = readRule(fd, h);
      if (rule.repeat === "weekly" && !rule.days.length) { ctx.toast("Pick at least one day"); return false; }
      if ((rule.start && !/^\d{4}-\d{2}-\d{2}$/.test(rule.start)) || (rule.end && !/^\d{4}-\d{2}-\d{2}$/.test(rule.end))) { ctx.toast("Pick a real date."); return false; }
      if (rule.repeat !== "once" && rule.end && rule.end < rule.start) { ctx.toast("The end date is before the start"); return false; }
      ctx.update((d) => {
        const x = d.habits.find((y) => y.id === h.id);
        if (x) applyRule(x, rule, !!fd.get("paused"));
      });
      ctx.toast("Repeat saved.");
      if (rule.times.length && rule.alerts.length) ctx.askPermission();
    },
  });
}

export function entryForm(ctx: YearCtx, r?: Reminder, preset: { habitId?: string; date?: string; time?: string } = {}) {
  ctx.openModal({
    title: r ? "Edit reminder" : "New reminder",
    body: (
      <>
        <label className="field">
          <span>Link to habit</span>
          <select className="input" name="habitId" defaultValue={r?.habitId ?? preset.habitId ?? ""}>
            <option value="">None</option>
            {ctx.S.habits.map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}
          </select>
        </label>
        <Field label="Title (optional if linked)" name="title" defaultValue={r?.title} maxLength={LIMITS.title} placeholder="e.g. Send invoices" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Time" name="time" type="time" defaultValue={r?.time || preset.time || "09:00"} required />
          <Field label="One date only (optional)" name="date" type="date" defaultValue={r?.date ?? preset.date ?? ""} />
        </div>
        <DayPicker days={r?.days} />
        <p className="text-xs text-muted/70">With a date it happens once. Clear the date to repeat on the chosen days.</p>
        <AlertPicker alerts={r?.alerts} />
        <Field label="Colour (linked reminders use the habit's)" name="color" type="color" defaultValue={r?.color || "#ff9a1f"} />
        {r && <button type="button" onClick={() => deleteEntry(ctx, r)} className="btn-ghost btn-sm text-red-400">Delete reminder</button>}
      </>
    ),
    submit: (fd) => {
      const data = {
        title: str(fd, "title").slice(0, LIMITS.title), habitId: str(fd, "habitId"), time: str(fd, "time"), date: str(fd, "date"),
        days: fd.getAll("days").map(Number), alerts: fd.getAll("alerts").map(Number), color: str(fd, "color"),
      };
      if (!data.title && !data.habitId) { ctx.toast("Add a title or link a habit"); return false; }
      if (!r && ctx.S.reminders.length >= LIMITS.reminders) { ctx.toast("You already have the most reminders this plan can hold."); return false; }
      if (!/^\d{2}:\d{2}$/.test(data.time)) { ctx.toast("Pick a time."); return false; }
      if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) { ctx.toast("Pick a real date."); return false; }
      if (!data.date && !data.days.length) { ctx.toast("Pick a date or at least one day"); return false; }
      ctx.update((d) => {
        if (r) Object.assign(d.reminders.find((x) => x.id === r.id)!, data);
        else d.reminders.push({ id: uid(), enabled: true, ...data });
      });
      ctx.toast(r ? "Reminder updated." : "Reminder added.");
      if (data.alerts.length) ctx.askPermission();
    },
  });
}

/** Opens the right form for something tapped on a calendar. */
export const editSlot = (ctx: YearCtx, s: Slot) => { if (s.entry) entryForm(ctx, s.entry); else if (s.habit) repeatForm(ctx, s.habit); };

export function deleteEntry(ctx: YearCtx, r: Reminder) {
  const title = r.title || ctx.S.habits.find((h) => h.id === r.habitId)?.title || "Reminder";
  confirmModal(ctx, "Delete reminder?", `“${title}” at ${r.time} will be removed.`, () => {
    ctx.update((d) => { d.reminders = d.reminders.filter((x) => x.id !== r.id); });
    ctx.toast("Reminder deleted.");
  });
}

/** The amount to earn. The owner's stays at a million. */
export function targetForm(ctx: YearCtx) {
  ctx.openModal({
    title: "Financial target",
    body: <Field label={`Amount to earn (${CURRENCY})`} name="target" type="number" required min="1" step="any" inputMode="decimal" defaultValue={targetOf(ctx.S)} />,
    submit: (fd) => {
      const target = +str(fd, "target");
      if (!(target > 0) || target > LIMITS.amount) { ctx.toast("Enter an amount above zero."); return false; }
      ctx.update((d) => { d.profile.target = target; });
      ctx.toast("Target saved.");
    },
  });
}

export function moneyForm(ctx: YearCtx, type: MoneyEntry["type"]) {
  ctx.openModal({
    title: { in: "Money earned", out: "Expense", save: "Money saved" }[type],
    body: (
      <>
        <Field label={`Amount (${CURRENCY})`} name="amount" type="number" required min="0.01" max={LIMITS.amount} step="any" inputMode="decimal" />
        <Field label="What for?" name="note" maxLength={LIMITS.note} placeholder={{ in: "e.g. Client payment, sales", out: "e.g. Rent, stock", save: "e.g. Savings account" }[type]} />
        <Field label="Date" name="date" type="date" defaultValue={today()} required />
      </>
    ),
    submit: (fd) => {
      const amount = Math.abs(+str(fd, "amount"));
      const date = str(fd, "date");
      if (!(amount > 0) || amount > LIMITS.amount) { ctx.toast("Enter an amount above zero."); return false; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { ctx.toast("Pick a real date."); return false; }
      if (ctx.S.money.length >= LIMITS.money) { ctx.toast("You already have the most money entries this plan can hold."); return false; }
      ctx.update((d) => { d.money.push({ id: uid(), type, amount, note: str(fd, "note").slice(0, LIMITS.note), date }); });
      if (type === "in") ctx.toast("Stacking. Keep going.");
    },
  });
}

export function confirmModal(ctx: YearCtx, title: string, text: string, yes: () => void) {
  ctx.openModal({ title, body: <p className="text-muted">{text}</p>, submit: () => { yes(); }, okLabel: "Delete", danger: true });
}

export function deleteGoal(ctx: YearCtx, g: Goal) {
  const count = ctx.S.habits.filter((h) => h.goalId === g.id).length;
  ctx.openModal({
    title: "Delete goal?",
    okLabel: "Delete",
    danger: true,
    body: (
      <>
        <p className="text-muted">“{g.title}” and its plan will be removed.</p>
        {count > 0 && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="habits" className="w-5 h-5 accent-flame" /> Also delete its {count} {count === 1 ? "habit" : "habits"} and their history
          </label>
        )}
      </>
    ),
    submit: (fd) => {
      const withHabits = !!fd.get("habits");
      ctx.update((d) => {
        d.goals = d.goals.filter((x) => x.id !== g.id);
        if (withHabits) {
          const gone = new Set(d.habits.filter((h) => h.goalId === g.id).map((h) => h.id));
          d.habits = d.habits.filter((h) => !gone.has(h.id));
          d.reminders = d.reminders.filter((r) => !gone.has(r.habitId));
        }
        // Kept habits stand alone, and are no longer held back by this goal's pause.
        for (const h of d.habits) if (h.goalId === g.id) { h.goalId = ""; if (h.pausedByGoal) pauseHabit(h, false); }
      });
      ctx.toast(withHabits ? "Goal and habits deleted." : "Goal deleted.");
    },
  });
}

export function deleteHabit(ctx: YearCtx, h: Habit) {
  confirmModal(ctx, "Delete habit?", `“${h.title}”, its history and its linked reminders will be removed.`, () => {
    ctx.update((d) => {
      d.habits = d.habits.filter((x) => x.id !== h.id);
      d.reminders = d.reminders.filter((r) => r.habitId !== h.id);
    });
    ctx.toast("Habit deleted.");
  });
}
