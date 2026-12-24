"use client";

import { addDays, colorOf, goalProgress, money, moneyTotals, pct, periodProgress, rangeScore, scheduled, streak, targetOf, today, treatInfo, weekStart, yearInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { deleteGoal, deleteHabit, goalForm, habitForm } from "../forms";
import { CheckIcon, TrashIcon } from "../icons";
import { useYear } from "../YearContext";

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="card">
    <p className="eyebrow">{label}</p>
    <p className="font-serif text-3xl lg:text-4xl mt-3">{value}</p>
  </div>
);

function SectionHead({ title, action, onAction }: { title: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-baseline justify-between mb-4">
      <h2 className="font-serif text-xl">{title}</h2>
      <button onClick={onAction} className="quiet-link">{action}</button>
    </div>
  );
}

export function HabitRow({ h }: { h: Habit }) {
  const ctx = useYear();
  const { S, markHabit } = ctx;
  const done = !!h.log[today()];
  const st = streak(h);
  const meta = [h.times.join(", "), periodProgress(h).label, st > 1 ? `🔥 ${st}` : ""].filter(Boolean).join(" · ");
  return (
    <div className="card flex items-center gap-4" style={{ borderLeft: `4px solid ${colorOf(S, h)}` }}>
      <button onClick={() => markHabit(h.id)} className={`check ${done ? "done" : ""}`} aria-pressed={done} aria-label={`Mark ${h.title} done`}>
        <CheckIcon />
      </button>
      <div className="flex-1 min-w-0">
        <p className={`font-medium ${done ? "line-through text-muted/50" : ""}`}>{h.title}</p>
        {meta && <p className="text-xs text-muted/60 mt-0.5">{meta}</p>}
      </div>
      <button onClick={() => deleteHabit(ctx, h)} className="p-1.5 rounded-lg text-red-400/80 hover:text-red-400 hover:bg-white/10" aria-label={`Delete ${h.title}`} title="Delete habit">
        <TrashIcon className="w-4 h-4" />
      </button>
    </div>
  );
}

export function Today() {
  const ctx = useYear();
  const { S, nav, claimTreat, toggleStep, openCheckIn } = ctx;
  const y = yearInfo(S);
  const k = today();
  const habits = S.habits.filter((h) => scheduled(h, k)).sort((a, b) => (a.times[0] ?? "").localeCompare(b.times[0] ?? ""));
  const doneCount = habits.filter((h) => h.log[k]).length;
  const treats = S.habits.map((h) => ({ h, t: treatInfo(h) })).filter((x) => x.h.treat && x.t.available > 0);
  const steps = S.goals.flatMap((g) => g.steps.filter((s) => !s.done).slice(0, 1).map((s) => ({ g, s }))).slice(0, 3);
  const monday = weekStart(k);
  const week = rangeScore(S, Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  const { earned } = moneyTotals(S);
  const target = targetOf(S);

  return (
    <>
      <section className="card-dark lg:p-10">
        <p className="eyebrow">Year 22</p>
        <p className="font-serif text-3xl lg:text-5xl mt-4">Day {y.day} <span className="text-muted/50 text-xl lg:text-3xl">of {y.total}</span></p>
        <div className="flex items-center gap-4 mt-8">
          <div className="bar flex-1"><i style={{ width: `${y.pct}%` }} /></div>
          <span className="eyebrow">{y.left} days left</span>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-3 lg:gap-4 mt-4">
        <Stat label="Habits" value={`${doneCount}/${habits.length}`} />
        <Stat label="This week" value={`${week.done}/${week.due}`} />
        <Stat label="Million" value={`${pct(earned, target).toFixed(earned ? 1 : 0)}%`} />
      </section>

      <div className="grid lg:grid-cols-5 gap-8 mt-10">
        <section className="lg:col-span-3">
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <h2 className="font-serif text-xl">Today</h2>
            <div className="flex items-center gap-4">
              <button onClick={() => openCheckIn()} className="btn btn-sm">Check in</button>
              <button onClick={() => habitForm(ctx)} className="quiet-link">+ Add</button>
            </div>
          </div>
          {habits.length ? (
            <div className="space-y-2">{habits.map((h) => <HabitRow key={h.id} h={h} />)}</div>
          ) : (
            <div className="card empty">Nothing scheduled</div>
          )}
        </section>

        <div className="lg:col-span-2 space-y-10">
          {treats.length > 0 && (
            <section>
              <h2 className="font-serif text-xl mb-4">Treats</h2>
              <div className="space-y-2">
                {treats.map(({ h, t }) => (
                  <div key={h.id} className="card flex items-center gap-3">
                    <p className="flex-1 font-medium">{h.treat}{t.available > 1 ? ` ×${t.available}` : ""}</p>
                    <button onClick={() => claimTreat(h.id)} className="btn btn-sm">Claim</button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHead title="Goals" action="All goals" onAction={() => nav("goals")} />
            <div className="card space-y-4">
              {S.goals.map((g) => {
                const p = goalProgress(S, g);
                return (
                  <div key={g.id}>
                    <div className="flex justify-between gap-3 text-sm"><span className="font-medium">{g.title}</span><span className="text-flame font-semibold">{Math.round(p)}%</span></div>
                    <div className="bar mt-2"><i style={{ width: `${p}%`, background: g.color }} /></div>
                  </div>
                );
              })}
              <button onClick={() => nav("money")} className="block w-full text-left">
                <span className="flex justify-between gap-3 text-sm"><span className="font-medium">Earned so far</span><span className="text-flame font-semibold">{money(S, earned)}</span></span>
                <span className="block text-xs text-muted/60 mt-0.5">of {money(S, target)}</span>
              </button>
            </div>
          </section>

          <section>
            <SectionHead title="Next steps" action="All goals" onAction={() => nav("goals")} />
            {steps.length ? (
              <div className="space-y-2">
                {steps.map(({ g, s }) => (
                  <div key={s.id} className="card flex items-center gap-4">
                    <button onClick={() => toggleStep(g.id, s.id)} className="check" aria-label="Mark step done"><CheckIcon /></button>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{s.text}</p>
                      <p className="text-xs text-muted/60 mt-0.5">{g.title}</p>
                    </div>
                    <button onClick={() => deleteGoal(ctx, g)} className="p-1.5 rounded-lg text-red-400/80 hover:text-red-400 hover:bg-white/10" aria-label={`Delete ${g.title}`} title="Delete goal">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card empty">
                No open steps
                <button onClick={() => goalForm(ctx)} className="quiet-link block mx-auto mt-2">+ New goal</button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
