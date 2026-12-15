"use client";

import type { InputHTMLAttributes } from "react";
import { DAYS, today, uid, yearInfo } from "@/lib/model";
import type { Goal, Habit, Reminder } from "@/lib/types";
import type { YearCtx } from "./YearContext";

type FieldProps = { label: string; name: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "name">;

export const Field = ({ label, name, ...input }: FieldProps) => (
  <label className="field">
    <span>{label}</span>
    <input className="input" name={name} {...input} />
  </label>
);

export const Area = ({ label, name, defaultValue = "" }: { label: string; name: string; defaultValue?: string }) => (
  <label className="field">
    <span>{label}</span>
    <textarea className="input" name={name} rows={2} defaultValue={defaultValue} />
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

export function goalForm(ctx: YearCtx, g?: Goal) {
  ctx.openModal({
    title: g ? "Edit goal" : "New goal",
    body: (
      <>
        <Field label="Goal" name="title" defaultValue={g?.title} required placeholder="e.g. Launch my business" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" name="category" defaultValue={g?.category} placeholder="Money, Health…" list="cats" />
          <Field label="Deadline" name="deadline" type="date" defaultValue={g?.deadline || yearInfo(ctx.S).end.toLocaleDateString("en-CA")} />
        </div>
        <datalist id="cats">
          {["Money", "Business", "Health", "Learning", "Relationships", "Personal"].map((c) => <option key={c}>{c}</option>)}
        </datalist>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Unit" name="unit" defaultValue={g?.unit ?? ""} placeholder="$, kg…" />
          <Field label="Now" name="current" type="number" step="any" defaultValue={g?.current ?? 0} />
          <Field label="Target" name="target" type="number" step="any" defaultValue={g?.target || ""} placeholder="optional" />
        </div>
        <Area label="Why does this matter?" name="why" defaultValue={g?.why} />
        {!g && <Area label="Plan — one step per line" name="steps" />}
      </>
    ),
    submit: (fd) => {
      const data = {
        title: str(fd, "title"), category: str(fd, "category"), deadline: str(fd, "deadline"), unit: str(fd, "unit"),
        current: +str(fd, "current") || 0, target: +str(fd, "target") || 0, why: str(fd, "why"),
      };
      if (g) {
        ctx.update((d) => Object.assign(d.goals.find((x) => x.id === g.id)!, data));
        return;
      }
      const steps = str(fd, "steps").split("\n").map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false }));
      const ng: Goal = { id: uid(), createdAt: today(), steps, ...data };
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
        <Field label={`Amount (${ctx.S.profile.currency})`} name="amount" type="number" required min="0.01" step="any" inputMode="decimal" />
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
