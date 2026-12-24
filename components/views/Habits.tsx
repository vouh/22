"use client";

import { addDays, colorOf, pct, periodProgress, ruleText, scheduled, streak, today, treatInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { deleteHabit, habitForm, repeatForm } from "../forms";
import { TrashIcon } from "../icons";
import { useYear } from "../YearContext";

function HabitCard({ h }: { h: Habit }) {
  const ctx = useYear();
  const { S, claimTreat } = ctx;
  const t = treatInfo(h);
  const g = S.goals.find((x) => x.id === h.goalId);
  const k = today();
  const p = periodProgress(h);
  const days = Array.from({ length: 14 }, (_, i) => addDays(k, i - 13));

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-xl leading-snug"><i className="cal-habit-pip inline-block mr-2" style={{ background: colorOf(S, h) }} aria-hidden="true" />{h.title}</h3>
          <p className="text-xs text-muted/60 mt-1">
            {h.pausedAt ? "Paused · " : ""}{ruleText(h)}
            {g ? ` · ${g.title}` : ""}
          </p>
        </div>
        <div className="flex items-start gap-1 flex-none">
          <span className="font-serif text-2xl text-flame" title="Scheduled times done in a row">{streak(h)}</span>
          <button onClick={() => deleteHabit(ctx, h)} className="p-1.5 rounded-lg text-red-400/80 hover:text-red-400 hover:bg-white/10" aria-label={`Delete ${h.title}`} title="Delete habit">
            <TrashIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      {p.due > 0 && (
        <div className="mt-5">
          <div className="flex justify-between text-xs text-muted/70"><span>{p.label}</span><span>{Math.round(p.pct)}%</span></div>
          <div className="bar mt-2"><i style={{ width: `${p.pct}%`, background: colorOf(S, h) }} /></div>
        </div>
      )}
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
        <button onClick={() => repeatForm(ctx, h)} className="btn-ghost btn-sm flex-1">Repeat</button>
        <button
          onClick={() => deleteHabit(ctx, h)}
          className="btn-ghost btn-sm text-red-400"
        >Delete</button>
      </div>
    </article>
  );
}

export function Habits() {
  const ctx = useYear();
  const { S } = ctx;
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
    </>
  );
}
