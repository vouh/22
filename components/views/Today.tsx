"use client";

import { QUOTES, goalProgress, money, netWorth, pct, scheduled, streak, today, treatInfo, yearInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { goalForm, habitForm } from "../forms";
import { CheckIcon } from "../icons";
import { useYear } from "../YearContext";

const Stat = ({ label, value, sub }: { label: string; value: string; sub: string }) => (
  <div className="card">
    <p className="text-xs font-semibold text-muted/70 uppercase tracking-wide">{label}</p>
    <p className="text-2xl lg:text-3xl font-extrabold mt-1">{value}</p>
    <p className="text-xs text-muted/60 mt-0.5">{sub}</p>
  </div>
);

export function HabitRow({ h }: { h: Habit }) {
  const { markHabit } = useYear();
  const done = !!h.log[today()];
  const t = treatInfo(h);
  const st = streak(h);
  return (
    <div className="card flex items-center gap-3">
      <button onClick={() => markHabit(h.id)} className={`check ${done ? "done" : ""}`} aria-pressed={done} aria-label={`Mark ${h.title} done`}>
        <CheckIcon />
      </button>
      <div className="flex-1 min-w-0">
        <p className={`font-semibold ${done ? "line-through text-muted/50" : ""}`}>{h.title}</p>
        <p className="text-xs text-muted/70 mt-0.5">
          {st ? `🔥 ${st} day streak · ` : ""}
          {h.treat ? `🎁 ${t.toNext} to “${h.treat}”` : ""}
          {h.remind && h.time ? ` · ⏰ ${h.time}` : ""}
        </p>
      </div>
    </div>
  );
}

export function Today() {
  const ctx = useYear();
  const { S, nav, claimTreat, toggleStep } = ctx;
  const y = yearInfo(S);
  const nw = netWorth(S);
  const target = +S.profile.target || 1000000;
  const k = today();
  const habits = S.habits.filter((h) => scheduled(h, k));
  const doneCount = habits.filter((h) => h.log[k]).length;
  const treats = S.habits.map((h) => ({ h, t: treatInfo(h) })).filter((x) => x.t.available > 0);
  const steps = S.goals.flatMap((g) => g.steps.filter((s) => !s.done).slice(0, 1).map((s) => ({ g, s })));
  const quote = QUOTES[(y.day - 1) % QUOTES.length];
  const bestStreak = S.habits.reduce((m, h) => Math.max(m, streak(h)), 0);
  const avgGoal = S.goals.length ? S.goals.reduce((t, g) => t + goalProgress(g), 0) / S.goals.length : 0;

  return (
    <>
      <section className="card-dark relative overflow-hidden lg:p-8">
        <svg className="absolute -right-10 -top-10 w-56 h-56 lg:w-80 lg:h-80 text-flame/20" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="6">
          <path d="M20 80 A45 45 0 0 1 80 20" />
          <path d="M35 80 A30 30 0 0 1 80 35" />
        </svg>
        <div className="relative lg:flex lg:items-end lg:justify-between lg:gap-10">
          <div className="flex-1">
            <p className="text-gold/80 text-sm font-semibold">Day {y.day} of {y.total} · {y.left} days left in year 22</p>
            <p className="mt-1 text-3xl lg:text-5xl font-extrabold tracking-tight">
              {money(S, nw)} <span className="text-gold/60 text-lg lg:text-2xl font-semibold">/ {money(S, target)}</span>
            </p>
            <div className="bar mt-4"><i style={{ width: `${pct(nw, target)}%` }} /></div>
            <div className="flex justify-between text-xs text-gold/70 mt-2 font-medium">
              <span>{pct(nw, target).toFixed(1)}% to the million</span>
              <span>Year {y.pct.toFixed(0)}% gone</span>
            </div>
          </div>
          <p className="mt-5 lg:mt-0 lg:max-w-xs italic font-semibold text-gold lg:text-lg">“{quote}”</p>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <Stat label="Today" value={`${doneCount}/${habits.length}`} sub="habits done" />
        <Stat label="Best streak" value={`🔥 ${bestStreak}`} sub="days" />
        <Stat label="Goals" value={`${Math.round(avgGoal)}%`} sub={`${S.goals.length} active`} />
        <Stat label="Treats" value={`🎁 ${treats.reduce((t, x) => t + x.t.available, 0)}`} sub="ready to claim" />
      </section>

      <div className="grid lg:grid-cols-5 gap-6 mt-6">
        <section className="lg:col-span-3">
          <div className="flex items-end justify-between mb-3">
            <h2 className="text-lg font-bold">Today&apos;s habits</h2>
            <button onClick={() => habitForm(ctx)} className="text-sm font-semibold text-flame">+ Add habit</button>
          </div>
          {habits.length ? (
            <div className="space-y-2">{habits.map((h) => <HabitRow key={h.id} h={h} />)}</div>
          ) : (
            <div className="card text-center text-muted/80">
              <p>No habits scheduled today.</p>
              <button onClick={() => habitForm(ctx)} className="btn btn-sm mt-3">Add a habit</button>
            </div>
          )}
        </section>

        <div className="lg:col-span-2 space-y-6">
          {treats.length > 0 && (
            <section>
              <h2 className="text-lg font-bold mb-3">🎁 Treats ready</h2>
              <div className="space-y-2">
                {treats.map(({ h, t }) => (
                  <div key={h.id} className="card flex items-center gap-3 border-2 border-flame">
                    <div className="flex-1">
                      <p className="font-bold">{h.treat || "A treat"}</p>
                      <p className="text-xs text-muted/70">Earned from “{h.title}”{t.available > 1 ? ` · ×${t.available}` : ""}</p>
                    </div>
                    <button onClick={() => claimTreat(h.id)} className="btn btn-leaf btn-sm">Claim</button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="text-lg font-bold">Next steps</h2>
              <button onClick={() => nav("goals")} className="text-sm font-semibold text-flame">All goals →</button>
            </div>
            {steps.length ? (
              <div className="space-y-2">
                {steps.map(({ g, s }) => (
                  <div key={s.id} className="card flex items-center gap-3">
                    <button onClick={() => toggleStep(g.id, s.id)} className="check" aria-label="Mark step done"><CheckIcon /></button>
                    <div className="min-w-0">
                      <p className="font-semibold">{s.text}</p>
                      <p className="text-xs text-muted/70">{g.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card text-center text-muted/80">
                <p>Every plan step is done. Time for bigger goals.</p>
                <button onClick={() => goalForm(ctx)} className="btn btn-sm mt-3">Add a goal</button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
