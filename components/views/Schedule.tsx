"use client";

import { useState, type CSSProperties } from "react";
import { addDays, colorOf, counts, fmtDate, fromKey, nextDue, ruleText, slotsOn, today, weekStart } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { habitForm, repeatForm } from "../forms";
import { useYear } from "../YearContext";

type Kind = "daily" | "weekly" | "interval" | "monthly" | "once" | "paused" | "none";
const KINDS: [Kind, string][] = [
  ["daily", "Every day"], ["weekly", "Days of the week"], ["interval", "Every few days"], ["monthly", "Monthly"], ["once", "Once"], ["paused", "Paused"],
];

/** How a habit repeats; "none" when it will never come up again. */
const kindOf = (h: Habit): Kind => (h.pausedAt ? "paused" : nextDue(h) ? h.repeat : "none");

const tint = (color: string) => ({ "--c": color }) as CSSProperties;
const weekday = (k: string) => fromKey(k).toLocaleDateString(undefined, { weekday: "short" });

/** One habit across the week: a filled box on each day it happens, with its time. */
function HabitLine({ h, week }: { h: Habit; week: string[] }) {
  const ctx = useYear();
  const { S } = ctx;
  const now = today();
  const next = h.pausedAt ? "" : nextDue(h);
  const inWeek = week.some((k) => counts(h, k));
  const note = inWeek ? "" : h.pausedAt ? "Paused" : next ? `Next on ${fmtDate(next)}` : "";
  const edit = () => repeatForm(ctx, h);
  return (
    <li className={`tt-row ${h.pausedAt ? "opacity-60" : ""}`} style={tint(colorOf(S, h))}>
      <div className="min-w-0">
        <button type="button" onClick={edit} className="tt-name">
          <span className="block font-medium leading-snug">{h.title}</span>
          <span className="block text-xs text-muted/60 mt-0.5">{h.pausedAt ? "Paused · " : ""}{ruleText(h)}</span>
        </button>
        {!h.times.length && !h.pausedAt && <button type="button" onClick={edit} className="tt-add">+ Add a time</button>}
      </div>
      {/* The name button does the same and says the rule in words, so this larger target is for pointers only. */}
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={edit} className="tt-days">
        {week.map((k) => {
          const times = [...new Set(slotsOn(S, k).filter((s) => s.habit?.id === h.id && s.time).map((s) => s.time))];
          const on = counts(h, k);
          const label = h.log[k] ? "✓" : on ? times[0] ?? "Any" : "";
          return (
            <span
              key={k} title={on ? `${weekday(k)} ${times.join(", ") || "any time"}${h.log[k] ? " · done" : ""}` : undefined}
              className={`tt-cell ${on ? "on" : ""} ${h.log[k] ? "done" : ""} ${k === now ? "today" : ""}`}
            >{label}{on && !h.log[k] && times.length > 1 && <small>+{times.length - 1}</small>}</span>
          );
        })}
        {note && <span className="tt-note">{note}</span>}
      </button>
    </li>
  );
}

export function Schedule() {
  const ctx = useYear();
  const { S } = ctx;
  const now = today();
  const [start, setStart] = useState(() => weekStart(now));
  const [picked, setPicked] = useState<Kind | "all">("all");
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const all = S.habits.map((h) => ({ h, kind: kindOf(h) }));
  const unset = all.filter((x) => x.kind === "none").map((x) => x.h);
  const kinds = KINDS.map(([id, label]) => ({ id, label, n: all.filter((x) => x.kind === id).length })).filter((x) => x.n);
  const filter = kinds.some((x) => x.id === picked) ? picked : "all"; // the last habit of a kind may have changed
  const shown = all.filter((x) => x.kind !== "none" && (filter === "all" || x.kind === filter)).map((x) => x.h);
  const emptyGoals = S.goals.filter((g) => !g.paused && !S.habits.some((h) => h.goalId === g.id));
  const most = Math.max(1, ...kinds.map((x) => x.n));

  const perDay = week.map((k) => ({ k, n: shown.filter((h) => counts(h, k)).length }));
  const busiest = Math.max(1, ...perDay.map((d) => d.n));
  const byTime = (a: Habit, b: Habit) => (a.times[0] ?? "99").localeCompare(b.times[0] ?? "99");
  const groups = [
    ...S.goals.map((g) => ({ id: g.id, title: g.title, color: g.color, deadline: g.deadline, habits: shown.filter((h) => h.goalId === g.id).sort(byTime) })),
    { id: "", title: "Other habits", color: "var(--flame)", deadline: "", habits: shown.filter((h) => !S.goals.some((g) => g.id === h.goalId)).sort(byTime) },
  ].filter((g) => g.habits.length);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <button className="cal-nav" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week">‹</button>
        <button className="btn-ghost btn-sm" onClick={() => setStart(weekStart(now))}>This week</button>
        <button className="cal-nav" onClick={() => setStart(addDays(start, 7))} aria-label="Next week">›</button>
        <h2 className="font-serif text-lg ml-1">{fromKey(week[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – {fmtDate(week[6])}</h2>
        <button onClick={() => habitForm(ctx)} className="btn btn-sm whitespace-nowrap ml-auto">+ Habit</button>
      </div>

      {(unset.length > 0 || emptyGoals.length > 0) && (
        <section className="card mb-4">
          <h3 className="font-serif text-lg">Not on your timetable yet</h3>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
            {unset.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => repeatForm(ctx, h)} className="tt-missing" style={tint(colorOf(S, h))}>
                  <span className="min-w-0"><b>{h.title}</b><span>{h.repeat === "weekly" && !h.days.length ? "No days picked" : h.repeat === "once" ? "One-off, not coming up again" : "Has ended"}</span></span>
                  <i>+ Set repeat</i>
                </button>
              </li>
            ))}
            {emptyGoals.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => habitForm(ctx, undefined, g.id)} className="tt-missing" style={tint(g.color)}>
                  <span className="min-w-0"><b>{g.title}</b><span>Goal with no habits</span></span>
                  <i>+ Add habit</i>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {kinds.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-4 mb-4">
          <section className="card">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="eyebrow">How they repeat</h3>
              {filter !== "all" && <button type="button" onClick={() => setPicked("all")} className="quiet-link">Show all</button>}
            </div>
            <div className="mt-3 space-y-1">
              {kinds.map(({ id, label, n }) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setPicked(filter === id ? "all" : id)} className={`tt-kind ${filter !== "all" && filter !== id ? "opacity-45" : ""}`}>
                  <span>{label}</span><span className="tt-track"><i style={{ width: `${(n / most) * 100}%` }} /></span><b>{n}</b>
                </button>
              ))}
            </div>
          </section>

          <section className="card flex flex-col">
            <h3 className="eyebrow">Habits each day</h3>
            <ul className="tt-bars">
              {perDay.map(({ k, n }) => (
                <li key={k} className={k === now ? "today" : ""} title={`${fmtDate(k)}: ${n} ${n === 1 ? "habit" : "habits"}`}>
                  <b>{n}</b><i style={{ height: `${(n / busiest) * 5}rem` }} aria-hidden="true" /><span>{weekday(k)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {groups.length ? (
        <section className="card tt">
          <div className="tt-row tt-head">
            <p className="tt-key"><span><i />Planned</span><span><i className="done">✓</i>Done</span></p>
            <div className="tt-days">
              {week.map((k) => <span key={k} className={k === now ? "today" : ""}>{weekday(k)}<b>{fromKey(k).getDate()}</b></span>)}
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.id}>
              <h3 className="tt-goal">
                <i className="cal-habit-pip" style={{ background: g.color }} aria-hidden="true" />
                <span className="font-serif text-lg leading-tight flex-1 min-w-0">{g.title}</span>
                {g.deadline && <span className="text-xs text-muted/60 flex-none">Due {fmtDate(g.deadline)}</span>}
              </h3>
              <ul>{g.habits.map((h) => <HabitLine key={h.id} h={h} week={week} />)}</ul>
            </div>
          ))}
        </section>
      ) : (
        !unset.length && !emptyGoals.length && <div className="card empty">No habits yet. Add one to start your timetable.</div>
      )}
    </>
  );
}
