"use client";

import { useState } from "react";
import { addDays, bestStreak, colorOf, consistency, counts, pauseHabit, pct, periodProgress, ruleText, streak, today, treatInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { deleteHabit, habitForm, repeatForm } from "../forms";
import { useYear } from "../YearContext";

/** One compact row; tapping it opens the stats and actions. */
function HabitItem({ h, open, onToggle }: { h: Habit; open: boolean; onToggle: () => void }) {
  const ctx = useYear();
  const { S, claimTreat, update, toast } = ctx;
  const paused = !!h.pausedAt;
  const t = treatInfo(h);
  const k = today();
  const p = periodProgress(h);
  const color = colorOf(S, h);
  const days = Array.from({ length: 14 }, (_, i) => addDays(k, i - 13));

  return (
    <li className={paused ? "opacity-70" : ""}>
      <button onClick={onToggle} aria-expanded={open} className="row w-full text-left">
        <span className="flex-1 min-w-0">
          <span className="block font-medium leading-snug">{h.title}</span>
          <span className="block text-xs text-muted/60 mt-1">{paused ? "Paused · " : ""}{ruleText(h)}</span>
        </span>
        <span className="text-right flex-none">
          <span className="block text-sm font-semibold text-flame">🔥 {streak(h)}</span>
          <span className="block text-xs text-muted/60 mt-1">{p.due ? `${p.done}/${p.due}` : "–"}</span>
        </span>
      </button>
      {open && (
        <div className="px-4 pb-4">
          <dl className="grid grid-cols-3 gap-2">
            {([["Streak", streak(h)], ["Best", bestStreak(h)], ["30 days", consistency([h]).label]] as const).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted/60">{label}</dt>
                <dd className="font-serif text-2xl text-flame">{value}</dd>
              </div>
            ))}
          </dl>
          {p.due > 0 && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted/70"><span>{p.label}</span><span>{Math.round(p.pct)}%</span></div>
              <div className="bar mt-2"><i style={{ width: `${p.pct}%`, background: color }} /></div>
            </div>
          )}
          <p className="text-xs text-muted/60 mt-4 mb-2">Last 14 days</p>
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(14,1fr)" }}>
            {days.map((d) => <i key={d} className={`dot ${h.log[d] ? "on" : counts(h, d) ? "" : "off"} ${d === k ? "today" : ""}`} title={d} />)}
          </div>
          {h.treat && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted/70"><span>{h.treat}</span><span>{t.every - t.toNext}/{t.every}</span></div>
              <div className="bar mt-2"><i style={{ width: `${pct(t.every - t.toNext, t.every)}%` }} /></div>
              {t.available > 0 && <button onClick={() => claimTreat(h.id)} className="btn btn-leaf btn-sm w-full mt-2">Claim{t.available > 1 ? ` ×${t.available}` : ""}</button>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => habitForm(ctx, h)} className="btn-ghost btn-sm">Edit</button>
            <button onClick={() => repeatForm(ctx, h)} className="btn-ghost btn-sm">Repeat</button>
            <button
              onClick={() => {
                update((d) => { const x = d.habits.find((y) => y.id === h.id); if (x) pauseHabit(x, !paused); });
                toast(paused ? "Habit resumed." : "Habit paused. Your streak is safe.");
              }}
              className={paused ? "btn btn-sm" : "btn-ghost btn-sm"}
            >{paused ? "Resume" : "Pause"}</button>
            <button onClick={() => deleteHabit(ctx, h)} className="btn-ghost btn-sm text-red-400">Delete</button>
          </div>
        </div>
      )}
    </li>
  );
}

export function Habits() {
  const ctx = useYear();
  const { S } = ctx;
  const [open, setOpen] = useState("");
  const groups = [
    ...S.goals.map((g) => ({ id: g.id, title: g.title, color: g.color, habits: S.habits.filter((h) => h.goalId === g.id) })),
    { id: "other", title: "Other habits", color: "var(--flame)", habits: S.habits.filter((h) => !S.goals.some((g) => g.id === h.goalId)) },
  ].filter((g) => g.habits.length);
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="eyebrow">{S.habits.length} {S.habits.length === 1 ? "habit" : "habits"}</p>
        <button onClick={() => habitForm(ctx)} className="btn btn-sm whitespace-nowrap">+ New habit</button>
      </div>
      {groups.length ? (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          {groups.map((g) => (
            <section key={g.id} className="min-w-0">
              <div className="flex items-center gap-2 mb-2 px-1">
                <i className="cal-habit-pip" style={{ background: g.color }} aria-hidden="true" />
                <h2 className="font-serif text-lg leading-tight flex-1">{g.title}</h2>
                <span className="text-xs text-muted/60 flex-none">{consistency(g.habits).label}</span>
              </div>
              <ul className="list">{g.habits.map((h) => <HabitItem key={h.id} h={h} open={open === h.id} onToggle={() => setOpen(open === h.id ? "" : h.id)} />)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="card empty">No habits yet</div>
      )}
    </>
  );
}
