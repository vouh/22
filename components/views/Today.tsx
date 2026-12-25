"use client";

import Image from "next/image";
import { colorOf, consistency, counts, goalProgress, money, moneyTotals, pct, periodProgress, streak, targetOf, today, treatInfo, weekScore, yearInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { AccessBadge } from "../AccessCode";
import { useLook } from "../Theme";
import { goalForm, habitForm } from "../forms";
import { CheckIcon } from "../icons";
import { useYear } from "../YearContext";

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="card max-sm:p-4">
    <p className="text-xs font-semibold text-muted/60">{label}</p>
    <p className="font-serif text-2xl lg:text-4xl mt-2 lg:mt-3">{value}</p>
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

function HabitRow({ h }: { h: Habit }) {
  const { S, markHabit } = useYear();
  const done = !!h.log[today()];
  const st = streak(h);
  const meta = [h.times.join(", "), periodProgress(h).label, st > 1 ? `🔥 ${st}` : ""].filter(Boolean).join(" · ");
  return (
    <li>
      <button onClick={() => markHabit(h.id)} className="row w-full text-left" aria-pressed={done} style={{ boxShadow: `inset 4px 0 ${colorOf(S, h)}` }}>
        <span className={`check ${done ? "done" : ""}`} aria-hidden="true"><CheckIcon /></span>
        <span className="flex-1 min-w-0">
          <span className={`block font-medium leading-snug ${done ? "line-through text-muted/50" : ""}`}>{h.title}</span>
          {meta && <span className="block text-xs text-muted/60 mt-1">{meta}</span>}
        </span>
      </button>
    </li>
  );
}

const PARTS: [string, (t: string) => boolean][] = [
  ["Morning", (t) => !!t && t < "12:00"], ["Afternoon", (t) => t >= "12:00" && t < "17:00"], ["Evening", (t) => t >= "17:00"], ["Any time", (t) => !t],
];

export function Today() {
  const ctx = useYear();
  const { S, user, nav, claimTreat, toggleStep, openCheckIn } = ctx;
  const { heroSrc } = useLook();
  const y = yearInfo(S);
  const k = today();
  const habits = S.habits.filter((h) => counts(h, k)).sort((a, b) => (a.times[0] ?? "").localeCompare(b.times[0] ?? ""));
  const doneCount = habits.filter((h) => h.log[k]).length;
  const treats = S.habits.map((h) => ({ h, t: treatInfo(h) })).filter((x) => x.h.treat && x.t.available > 0);
  const steps = S.goals.flatMap((g) => g.steps.filter((s) => !s.done).slice(0, 1).map((s) => ({ g, s }))).slice(0, 3);
  const week = weekScore(S);
  const { earned } = moneyTotals(S);
  const target = targetOf(S);

  return (
    <>
      {heroSrc && <Image src={heroSrc} alt="" width={1200} height={500} unoptimized className="today-hero" />}
      <section className="card-dark max-sm:p-5 lg:p-10">
        <div className="flex items-center justify-between gap-3"><p className="eyebrow">{user.owner ? "Year 22" : "This year"}</p><AccessBadge /></div>
        <p className="font-serif text-3xl lg:text-5xl mt-2 lg:mt-4">Day {y.day} <span className="text-muted/50 text-xl lg:text-3xl">of {y.total}</span></p>
        <div className="flex items-center gap-4 mt-4 lg:mt-8">
          <div className="bar flex-1"><i style={{ width: `${y.pct}%` }} /></div>
          <span className="eyebrow">{y.left} days left</span>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mt-4">
        <Stat label="Habits" value={`${doneCount}/${habits.length}`} />
        <Stat label="This week" value={`${week.done}/${week.due}`} />
        <Stat label="Consistency · 30 days" value={consistency(S.habits).label} />
        <Stat label={user.owner ? "Million" : "Financial target"} value={`${pct(earned, target).toFixed(earned ? 1 : 0)}%`} />
      </section>

      <div className="grid lg:grid-cols-5 gap-8 mt-7 lg:mt-10">
        <section className="lg:col-span-3">
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <h2 className="font-serif text-xl">Today</h2>
            <div className="flex items-center gap-4">
              <button onClick={() => openCheckIn()} className="btn btn-sm">Check in</button>
              <button onClick={() => habitForm(ctx)} className="quiet-link">+ Add</button>
            </div>
          </div>
          {habits.length ? (
            <div className="space-y-5">
              {PARTS.map(([name, fits]) => {
                const part = habits.filter((h) => fits(h.times[0] ?? ""));
                return part.length > 0 && (
                  <section key={name}>
                    <h3 className="eyebrow mb-2 px-1 flex justify-between"><span>{name}</span><span>{part.filter((h) => h.log[k]).length}/{part.length}</span></h3>
                    <ul className="list">{part.map((h) => <HabitRow key={h.id} h={h} />)}</ul>
                  </section>
                );
              })}
            </div>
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
