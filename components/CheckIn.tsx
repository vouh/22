"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, colorOf, fromKey, notDueReason, pct, periodProgress, repeats, streak, today, yearInfo } from "@/lib/model";
import type { Habit } from "@/lib/types";
import { CheckIcon, CloseIcon } from "./icons";
import { useYear } from "./YearContext";

function Row({ h, day }: { h: Habit; day: string }) {
  const { markHabit, skipHabit } = useYear();
  const done = !!h.log[day];
  const skipped = !!h.skips[day];
  const st = streak(h);
  const meta = [h.times.join(", "), periodProgress(h, day).label, st > 1 ? `🔥 ${st}` : ""].filter(Boolean).join(" · ");
  return (
    <div className={`ci-row ${done ? "done" : ""}`}>
      <button type="button" className="flex items-center gap-3 flex-1 min-w-0 text-left" onClick={() => markHabit(h.id, undefined, day)} aria-pressed={done}>
        <span className={`check ${done ? "done" : ""}`} aria-hidden="true"><CheckIcon /></span>
        <span className="min-w-0">
          <span className={`block text-sm font-medium leading-snug ${done || skipped ? "text-muted/50" : ""} ${done ? "line-through" : ""}`}>{h.title}</span>
          <span className="block text-xs text-muted/60 mt-0.5">{skipped ? "Skipped" : meta}</span>
        </span>
      </button>
      {!done && (
        <button type="button" onClick={() => skipHabit(h.id, day)} className="text-xs text-muted/60 hover:text-cream p-2 flex-none" aria-pressed={skipped} aria-label={`${skipped ? "Undo skip" : "Skip"} ${h.title}`}>
          {skipped ? "Undo" : "Skip"}
        </button>
      )}
    </div>
  );
}

/** Welcome screen and daily check-in: every goal with the habits due that day. */
export function CheckInModal({ onClose }: { onClose: () => void }) {
  const { S } = useYear();
  const ref = useRef<HTMLDialogElement>(null);
  const [day, setDay] = useState(today);
  const isToday = day === today();
  const due = S.habits.filter((h) => h.log[day] || repeats(h, day));
  const counted = due.filter((h) => !h.skips[day]);
  const done = counted.filter((h) => h.log[day]).length;
  const hour = new Date().getHours();
  const greet = `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}${S.profile.name ? `, ${S.profile.name}` : ""}`;
  const notDue = S.habits.filter((h) => !due.includes(h));
  const others = S.habits.filter((h) => !S.goals.some((g) => g.id === h.goalId));

  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);

  const list = (habits: Habit[]) => {
    const now = habits.filter((h) => due.includes(h));
    return now.length
      ? <div className="grid sm:grid-cols-2 gap-2">{now.map((h) => <Row key={h.id} h={h} day={day} />)}</div>
      : <p className="text-sm text-muted/60">{habits.length ? "Nothing due this day" : "No habits yet"}</p>;
  };

  return (
    <dialog ref={ref} className="modal ci" onClose={() => { if (!ref.current?.open) onClose(); }} aria-labelledby="ci-title">
      <header className="ci-head">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">{isToday ? `Today · Day ${yearInfo(S).day}` : "Check in"}</p>
            <h2 id="ci-title" className="font-serif text-2xl mt-1">{greet}</h2>
          </div>
          <button type="button" onClick={onClose} className="tap p-1 rounded-lg hover:bg-white/10" aria-label="Close"><CloseIcon className="w-5 h-5" /></button>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <button type="button" className="cal-nav" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">‹</button>
          <p className="text-sm font-semibold flex-1 text-center">{fromKey(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p>
          <button type="button" className="cal-nav disabled:opacity-30" onClick={() => setDay(addDays(day, 1))} disabled={isToday} aria-label="Next day">›</button>
        </div>
        <div className="flex items-center gap-3 mt-3">
          <div className="bar flex-1"><i style={{ width: `${pct(done, counted.length)}%` }} /></div>
          <span className="text-xs font-semibold">{done}/{counted.length} done</span>
        </div>
      </header>

      <div className="p-4 sm:p-6 space-y-7">
        {S.goals.map((g, i) => (
          <section key={g.id}>
            <p className="eyebrow flex items-center gap-2"><i className="cal-habit-pip" style={{ background: g.color }} aria-hidden="true" />Goal {i + 1}</p>
            <h3 className="font-serif text-lg mt-1 mb-3">{g.title}</h3>
            {g.paused && !due.some((h) => h.goalId === g.id) ? <p className="text-sm text-muted/60">Paused</p> : list(S.habits.filter((h) => h.goalId === g.id))}
          </section>
        ))}
        {others.length > 0 && (
          <section>
            <p className="eyebrow mb-3 flex items-center gap-2"><i className="cal-habit-pip" style={{ background: colorOf(S, others[0]) }} aria-hidden="true" />Other habits</p>
            {list(others)}
          </section>
        )}
        {notDue.length > 0 && (
          <section>
            <p className="eyebrow mb-3">{isToday ? "Not due today" : "Not due this day"} · {notDue.length}</p>
            <ul className="space-y-2">
              {notDue.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0">{h.title}</span>
                  <span className="text-xs text-muted/60 flex-none">{notDueReason(h, day)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!S.goals.length && !others.length && <div className="empty">No goals or habits yet</div>}
      </div>

      <footer className="ci-foot"><button type="button" onClick={onClose} className="btn w-full">Go to dashboard</button></footer>
    </dialog>
  );
}
