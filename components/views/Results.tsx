"use client";

import {
  bestStreak, categoryProgress, colorOf, dayScore, fromKey, goalProgress, habitRate,
  lastDays, perfectStreak, rangeScore, streak, trackedCategories,
} from "@/lib/model";
import { useYear } from "../YearContext";

function Ring({ value, label }: { value: number; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="result-ring">
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r={r} className="result-ring-bg" />
        <circle
          cx="44" cy="44" r={r} className="result-ring-fg"
          strokeDasharray={`${c}`}
          strokeDashoffset={`${c - (pct / 100) * c}`}
        />
      </svg>
      <div>
        <p className="font-serif text-3xl">{Math.round(pct)}%</p>
        <p className="eyebrow mt-1">{label}</p>
      </div>
    </div>
  );
}

function GoalRow({ id }: { id: string }) {
  const { S, user } = useYear();
  const g = S.goals.find((x) => x.id === id)!;
  const p = goalProgress(S, g);
  const linked = S.habits.filter((h) => h.goalId === g.id);
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-medium truncate">{g.title}</span>
        <span className="text-flame font-semibold">{Math.round(p)}%</span>
      </div>
      <div className="bar mt-2"><i style={{ width: `${p}%` }} /></div>
      <p className="text-xs text-muted/60 mt-1.5">
        {g.money ? (user.owner ? "From the million tracker" : "From the financial target") : g.steps.length ? `${g.steps.filter((s) => s.done).length}/${g.steps.length} steps` : "From its habits · 30 days"}
        {g.category ? ` · ${g.category}` : " · Uncategorized"}
        {linked.length ? ` · ${linked.length} linked ${linked.length === 1 ? "habit" : "habits"}` : ""}
      </p>
    </div>
  );
}

function HabitRow({ id, days }: { id: string; days: string[] }) {
  const { S } = useYear();
  const h = S.habits.find((x) => x.id === id)!;
  const rate = habitRate(h, days);
  const goal = S.goals.find((g) => g.id === h.goalId);
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-medium truncate flex items-center gap-2">
          <i className="cal-dot" style={{ background: colorOf(S, h) }} />
          {h.title}
        </span>
        <span className="text-flame font-semibold">{Math.round(rate.pct)}%</span>
      </div>
      <div className="bar mt-2"><i style={{ width: `${rate.pct}%`, background: colorOf(S, h) }} /></div>
      <p className="text-xs text-muted/60 mt-1.5">
        {rate.done}/{rate.due} in 30 days · streak {streak(h)} · best {bestStreak(h)}
        {goal ? ` · ${goal.title}${goal.category ? ` · ${goal.category}` : ""}` : " · No linked goal"}
      </p>
    </div>
  );
}

export function Results() {
  const { S } = useYear();
  const days = lastDays(14);
  const month = lastDays(30);
  const categories = trackedCategories(S);
  const uncategorized = categoryProgress(S, "", month);
  const goalsPct = S.goals.length ? S.goals.reduce((t, g) => t + goalProgress(S, g), 0) / S.goals.length : 0;
  const habitsMonth = rangeScore(S.habits, month);
  const bestHabit = S.habits.reduce((m, h) => Math.max(m, streak(h)), 0);
  const bestEver = S.habits.reduce((m, h) => Math.max(m, bestStreak(h)), 0);
  const daily = days.map((k) => ({ k, ...dayScore(S, k) }));
  const maxBar = Math.max(1, ...daily.map((d) => d.due));
  const categoryRows = [
    ...categories.map((name) => ({ name, ...categoryProgress(S, name, month) })),
    ...(uncategorized.goals.length || uncategorized.habits.length
      ? [{ name: "Uncategorized", ...uncategorized }]
      : []),
  ];

  return (
    <>
      <section className="grid sm:grid-cols-3 gap-3 lg:gap-4">
        <div className="card"><Ring value={goalsPct} label="Goal progress" /></div>
        <div className="card"><Ring value={habitsMonth.pct} label="Habits · 30 days" /></div>
        <div className="card">
          <p className="eyebrow">Streaks</p>
          <p className="font-serif text-3xl lg:text-4xl mt-3 text-flame">{perfectStreak(S)}</p>
          <p className="text-xs text-muted/60 mt-1">perfect days in a row</p>
          <p className="text-sm mt-4">Best current habit streak <strong>{bestHabit}</strong></p>
          <p className="text-sm mt-1">Longest habit streak <strong>{bestEver}</strong></p>
        </div>
      </section>

      <p className="eyebrow mt-5">
        Tracking {categories.length} {categories.length === 1 ? "category" : "categories"}
        {" · "}{S.goals.length} {S.goals.length === 1 ? "goal" : "goals"}
        {" · "}{S.habits.length} {S.habits.length === 1 ? "habit" : "habits"}
      </p>

      <section className="card mt-4">
        <div className="flex items-baseline justify-between gap-3 mb-5">
          <h2 className="font-serif text-xl">Last 14 days</h2>
          <p className="eyebrow">{Math.round(rangeScore(S.habits, days).pct)}% done</p>
        </div>
        <div className="result-bars" role="img" aria-label="Habit completion for the last 14 days">
          {daily.map((d) => (
            <div key={d.k} className="result-bar">
              <i style={{ height: `${(d.done / maxBar) * 100}%` }} title={`${d.done}/${d.due}`} />
              <span>{fromKey(d.k).getDate()}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card mt-4">
        <h2 className="font-serif text-xl mb-4">Every category</h2>
        {categoryRows.length ? (
          <div className="space-y-5">
            {categoryRows.map((c) => (
              <div key={c.name}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-flame font-semibold">{Math.round(c.goalsPct)}% goals · {Math.round(c.habitPct)}% habits</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 mt-2">
                  <div>
                    <p className="text-[.68rem] uppercase tracking-[.16em] text-muted/50 mb-1">Goals</p>
                    <div className="bar"><i style={{ width: `${c.goalsPct}%` }} /></div>
                  </div>
                  <div>
                    <p className="text-[.68rem] uppercase tracking-[.16em] text-muted/50 mb-1">Habits · 30 days</p>
                    <div className="bar"><i style={{ width: `${c.habitPct}%` }} /></div>
                  </div>
                </div>
                <p className="text-xs text-muted/60 mt-1.5">
                  {c.goals.length} {c.goals.length === 1 ? "goal" : "goals"}
                  {" · "}{c.habits.length} {c.habits.length === 1 ? "habit" : "habits"}
                  {c.habits.length ? ` · best streak ${c.streak}` : ""}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No categories yet</div>
        )}
      </section>

      <section className="grid lg:grid-cols-2 gap-4 mt-4">
        <div className="card">
          <h2 className="font-serif text-xl mb-4">Every goal</h2>
          {S.goals.length ? (
            <div className="space-y-4">{S.goals.map((g) => <GoalRow key={g.id} id={g.id} />)}</div>
          ) : (
            <div className="empty">No goals yet</div>
          )}
        </div>

        <div className="card">
          <h2 className="font-serif text-xl mb-4">Every habit & streak</h2>
          {S.habits.length ? (
            <div className="space-y-4">{S.habits.map((h) => <HabitRow key={h.id} id={h.id} days={month} />)}</div>
          ) : (
            <div className="empty">No habits yet</div>
          )}
        </div>
      </section>
    </>
  );
}
