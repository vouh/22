"use client";

import type { InputHTMLAttributes } from "react";
import { CURRENCY, DAYS, today, uid, yearInfo } from "@/lib/model";
import type { Goal, Habit, Reminder } from "@/lib/types";
import type { YearCtx } from "./YearContext";

type FieldProps = { label: string; name: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "name">;

export const Field = ({ label, name, ...input }: FieldProps) => (
  <label className="field">
    <span>{label}</span>
    <input className="input" name={name} {...input} />
  </label>
);

export const Area = ({ label, name, defaultValue = "", rows = 2 }: { label: string; name: string; defaultValue?: string; rows?: number }) => (
  <label className="field">
    <span>{label}</span>
    <textarea className="input" name={name} rows={rows} defaultValue={defaultValue} />
  </label>
);

export const DayPicker = ({ days = [0, 1, 2, 3, 4, 5, 6] }: { days?: number[] }) => (
  <div className="field">
    <span>Days</span>
    <div className="flex justify-between">
      {DAYS.map((d, i) => (
        <label key={i} className="day-chip relative">
          <input type="checkbox" name="days" value={i} defaultChecked={days.includes(i)} />
          <span>{d}</span>
        </label>
      ))}
    </div>
  </div>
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
        <Field label="Goal" name="title" defaultValue={g?.title} required placeholder="e.g. Launch my business" />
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
        <Area label="Why does this matter?" name="why" defaultValue={g?.why} />
        <Area label="Plan — one step per line" name="steps" rows={5} defaultValue={g?.steps.map((s) => s.text).join("\n")} />
        {g && (
          <button type="button" onClick={() => deleteGoal(ctx, g)} className="btn-ghost btn-sm text-red-400">
            Delete goal
          </button>
        )}
      </>
    ),
    submit: (fd) => {
      const data = {
        title: str(fd, "title"), category: str(fd, "category"), deadline: str(fd, "deadline"), why: str(fd, "why"),
      };
      if (!data.title) { ctx.toast("Give the goal a name."); return false; }
      const lines = stepLines(fd);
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

export function habitForm(ctx: YearCtx, h?: Habit) {
  ctx.openModal({
    title: h ? "Edit habit" : "New habit",
    body: (
      <>
        <Field label="Habit" name="title" defaultValue={h?.title} required placeholder="e.g. Read 10 pages" />
        <label className="field">
          <span>Supports goal</span>
          <select className="input" name="goalId" defaultValue={h?.goalId ?? ""}>
            <option value="">— none —</option>
            {ctx.S.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
        <DayPicker days={h?.days} />
        <div className="grid grid-cols-2 gap-3 items-end">
          <Field label="Reminder time" name="time" type="time" defaultValue={h?.time || "08:00"} />
          <label className="flex items-center gap-2 pb-3 font-semibold text-sm">
            <input type="checkbox" name="remind" className="w-5 h-5 accent-flame" defaultChecked={h?.remind !== false} /> Notify me
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2"><Field label="Treat 🎁" name="treat" defaultValue={h?.treat} placeholder="e.g. Pizza night" /></div>
          <Field label="Every N check-ins" name="every" type="number" min={1} defaultValue={h?.every || 7} />
        </div>
        {h && (
          <button type="button" onClick={() => deleteHabit(ctx, h)} className="btn-ghost btn-sm text-red-400">
            Delete habit
          </button>
        )}
      </>
    ),
    submit: (fd) => {
      const days = fd.getAll("days").map(Number);
      if (!days.length) { ctx.toast("Pick at least one day"); return false; }
      const data = {
        title: str(fd, "title"), goalId: str(fd, "goalId"), days, time: str(fd, "time"),
        remind: fd.get("remind") === "on", treat: str(fd, "treat"), every: Math.max(1, +str(fd, "every") || 7),
      };
      if (h) ctx.update((d) => Object.assign(d.habits.find((x) => x.id === h.id)!, data));
      else { ctx.update((d) => { d.habits.push({ id: uid(), claimed: 0, log: {}, ...data }); }); ctx.toast("Habit added. Show up every day."); }
      if (data.remind) ctx.askPermission();
    },
  });
}

export function reminderForm(ctx: YearCtx, r?: Reminder) {
  ctx.openModal({
    title: r ? "Edit reminder" : "New reminder",
    body: (
      <>
        <Field label="Remind me to…" name="title" defaultValue={r?.title} required placeholder="e.g. Send invoices" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Time" name="time" type="time" defaultValue={r?.time || "09:00"} required />
          <Field label="One-off date (optional)" name="date" type="date" defaultValue={r?.date || ""} />
        </div>
        <DayPicker days={r?.days} />
        <p className="text-xs text-muted/70">If you set a date, it fires once on that date. Otherwise it repeats on the chosen days.</p>
      </>
    ),
    submit: (fd) => {
      const days = fd.getAll("days").map(Number);
      const data = { title: str(fd, "title"), time: str(fd, "time"), date: str(fd, "date"), days };
      if (!data.date && !days.length) { ctx.toast("Pick a date or at least one day"); return false; }
      ctx.update((d) => {
        if (r) { Object.assign(d.reminders.find((x) => x.id === r.id)!, data); delete d.fired["r:" + r.id]; }
        else d.reminders.push({ id: uid(), enabled: true, ...data });
      });
      ctx.askPermission();
    },
  });
}

export function moneyForm(ctx: YearCtx, type: "in" | "out") {
  ctx.openModal({
    title: type === "out" ? "Money out" : "Money in",
    body: (
      <>
        <Field label={`Amount (${CURRENCY})`} name="amount" type="number" required min="0.01" step="any" inputMode="decimal" />
        <Field label="What for?" name="note" placeholder={type === "out" ? "e.g. Rent, stock" : "e.g. Client payment, sales"} />
        <Field label="Date" name="date" type="date" defaultValue={today()} required />
      </>
    ),
    submit: (fd) => {
      ctx.update((d) => { d.money.push({ id: uid(), type, amount: Math.abs(+str(fd, "amount")), note: str(fd, "note"), date: str(fd, "date") }); });
      if (type === "in") ctx.toast("Stacking. Keep going.");
    },
  });
}

export function confirmModal(ctx: YearCtx, title: string, text: string, yes: () => void) {
  ctx.openModal({ title, body: <p className="text-muted">{text}</p>, submit: () => { yes(); }, okLabel: "Delete", danger: true });
}

export function deleteGoal(ctx: YearCtx, g: Goal) {
  confirmModal(ctx, "Delete goal?", `“${g.title}” and its plan will be removed. Linked habits stay, unlinked from this goal.`, () => {
    ctx.update((d) => {
      d.goals = d.goals.filter((x) => x.id !== g.id);
      for (const h of d.habits) if (h.goalId === g.id) h.goalId = "";
    });
    ctx.toast("Goal deleted.");
  });
}

export function deleteHabit(ctx: YearCtx, h: Habit) {
  confirmModal(ctx, "Delete habit?", `“${h.title}” and its history will be removed.`, () => {
    ctx.update((d) => {
      d.habits = d.habits.filter((x) => x.id !== h.id);
      delete d.fired["h:" + h.id];
    });
    ctx.toast("Habit deleted.");
  });
}
