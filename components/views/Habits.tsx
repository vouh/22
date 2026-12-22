"use client";

import { addDays, dayList, fmtDate, pct, scheduled, streak, today, treatInfo } from "@/lib/model";
import { notifPermission } from "@/lib/notify";
import type { Habit } from "@/lib/types";
import { confirmModal, habitForm, reminderForm } from "../forms";
import { useYear } from "../YearContext";

function HabitCard({ h }: { h: Habit }) {
  const ctx = useYear();
  const { S, claimTreat, update } = ctx;
  const t = treatInfo(h);
  const g = S.goals.find((x) => x.id === h.goalId);
  const k = today();
  const days = Array.from({ length: 14 }, (_, i) => addDays(k, i - 13));

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-xl leading-snug">{h.title}</h3>
          <p className="text-xs text-muted/60 mt-1">
            {dayList(h.days)}
            {h.remind && h.time ? ` · ${h.time}` : ""}
            {g ? ` · ${g.title}` : ""}
          </p>
        </div>
        <span className="font-serif text-2xl text-flame" title="Current streak">{streak(h)}</span>
      </div>
      <div className="grid gap-1 mt-5" style={{ gridTemplateColumns: "repeat(14,1fr)" }}>
        {days.map((d) => (
          <i key={d} className={`dot ${h.log[d] ? "on" : scheduled(h, d) ? "" : "off"} ${d === k ? "today" : ""}`} title={d} />
        ))}
      </div>
      {h.treat && (
        <div className="mt-5">
          <div className="flex justify-between text-xs text-muted/70">
            <span>{h.treat}</span>
            <span>{t.every - t.toNext}/{t.every}</span>
          </div>
          <div className="bar mt-2"><i style={{ width: `${pct(t.every - t.toNext, t.every)}%` }} /></div>
          {t.available > 0 && (
            <button onClick={() => claimTreat(h.id)} className="btn btn-leaf btn-sm w-full mt-2">
              Claim{t.available > 1 ? ` ×${t.available}` : ""}
            </button>
          )}
        </div>
      )}
      <div className="flex gap-2 mt-5">
        <button onClick={() => habitForm(ctx, h)} className="btn-ghost btn-sm flex-1">Edit</button>
        <button
          onClick={() => confirmModal(ctx, "Delete habit?", `“${h.title}” and its history will be removed.`, () => update((d) => { d.habits = d.habits.filter((x) => x.id !== h.id); }))}
          className="btn-ghost btn-sm text-red-400"
        >Delete</button>
      </div>
    </article>
  );
}

function NotifBanner() {
  const { askPermission } = useYear();
  const perm = notifPermission();
  if (perm === "unsupported") return <p className="text-sm text-muted/60 mb-3">Notifications aren&apos;t supported in this browser.</p>;
  if (perm === "granted") return null;
  return (
    <div className="card mb-3 flex items-center gap-3">
      <p className="flex-1 text-sm text-muted/80">
        {perm === "denied" ? "Notifications are blocked in browser settings." : "Notifications are off."}
      </p>
      {perm === "default" && <button onClick={() => askPermission(true)} className="btn btn-sm">Turn on</button>}
    </div>
  );
}

export function Habits() {
  const ctx = useYear();
  const { S, update } = ctx;
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-6">
        <p className="eyebrow">{S.habits.length} {S.habits.length === 1 ? "habit" : "habits"}</p>
        <button onClick={() => habitForm(ctx)} className="btn btn-sm whitespace-nowrap">+ New habit</button>
      </div>
      {S.habits.length ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">{S.habits.map((h) => <HabitCard key={h.id} h={h} />)}</div>
      ) : (
        <div className="card empty">No habits yet</div>
      )}

      <div className="flex items-baseline justify-between mt-12 mb-4">
        <h2 className="font-serif text-xl">Reminders</h2>
        <button onClick={() => reminderForm(ctx)} className="quiet-link">+ Add</button>
      </div>
      <NotifBanner />
      {S.reminders.length ? (
        <div className="grid md:grid-cols-2 gap-2">
          {S.reminders.map((r) => (
            <div key={r.id} className="card flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className={`font-medium ${r.enabled ? "" : "text-muted/40"}`}>{r.title}</p>
                <p className="text-xs text-muted/60 mt-0.5">{r.time} · {r.date ? fmtDate(r.date) : dayList(r.days)}</p>
              </div>
              <button onClick={() => update((d) => { const x = d.reminders.find((y) => y.id === r.id)!; x.enabled = !x.enabled; })} className="btn-ghost btn-sm">
                {r.enabled ? "On" : "Off"}
              </button>
              <button onClick={() => reminderForm(ctx, r)} className="text-muted/60 px-1" aria-label="Edit">✎</button>
              <button onClick={() => update((d) => { d.reminders = d.reminders.filter((x) => x.id !== r.id); })} className="text-muted/40 hover:text-red-400 px-1" aria-label="Delete">✕</button>
            </div>
          ))}
        </div>
      ) : (
        <div className="card empty">No reminders yet</div>
      )}
    </>
  );
}
