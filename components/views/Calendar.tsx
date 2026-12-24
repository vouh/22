"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { dayScore, fmtDate, fromKey, monthGrid, monthLabel, shiftMonth, slotsOn, today, WEEK } from "@/lib/model";
import { alertText, editSlot, entryForm } from "../forms";
import { useYear } from "../YearContext";

const MAX_CHIPS = 4;

export function Calendar() {
  const ctx = useYear();
  const { S } = ctx;
  const now = today();
  const [month, setMonth] = useState(() => now.slice(0, 7));
  const [selected, setSelected] = useState(now);
  const cells = useMemo(() => monthGrid(month), [month]);
  const agenda = slotsOn(S, selected);

  const goMonth = (n: number) => {
    const next = shiftMonth(month, n);
    setMonth(next);
    setSelected(next === now.slice(0, 7) ? now : `${next}-01`);
  };

  return (
    <>
      <section className="card cal-board">
        <div className="flex items-center gap-2 mb-5">
          <button className="cal-nav" onClick={() => goMonth(-1)} aria-label="Previous month">‹</button>
          <h2 className="font-serif text-xl lg:text-2xl min-w-[10rem] text-center">{monthLabel(month)}</h2>
          <button className="cal-nav" onClick={() => goMonth(1)} aria-label="Next month">›</button>
        </div>

        <div className="cal-weekdays">
          {WEEK.map((w) => <span key={w.d}>{w.name}</span>)}
        </div>
        <div className="cal-grid">
          {cells.map(({ key, inMonth }) => {
            const slots = slotsOn(S, key);
            const score = dayScore(S, key);
            return (
              <button
                key={key}
                onClick={() => { setSelected(key); if (!inMonth) setMonth(key.slice(0, 7)); }}
                className={`cal-day ${inMonth ? "" : "out"} ${key === now ? "today" : ""} ${key === selected ? "selected" : ""}`}
                aria-pressed={key === selected}
                aria-label={`${fmtDate(key)}, ${slots.length} scheduled${score.due ? `, ${score.done} of ${score.due} habits done` : ""}`}
              >
                <span className="cal-num">{fromKey(key).getDate()}</span>
                {/* Phones get one dot per colour, filled when all of it is done; wider screens get titled bars. */}
                <span className="cal-marks md:hidden" aria-hidden="true">
                  {[...new Set(slots.map((s) => s.color))].slice(0, 8).map((c) => <i key={c} className="cal-dot" style={{ background: slots.every((s) => s.color !== c || s.done) ? c : "transparent", borderColor: c }} />)}
                </span>
                <span className="hidden md:grid gap-0.5 w-full" aria-hidden="true">
                  {slots.slice(0, MAX_CHIPS).map((s) => (
                    <span key={s.key + s.time} className={`cal-chip ${s.done ? "done" : ""}`} style={{ "--c": s.color } as CSSProperties}>{s.time} {s.title}</span>
                  ))}
                  {slots.length > MAX_CHIPS && <span className="text-[.65rem] text-muted/70">+{slots.length - MAX_CHIPS} more</span>}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 mt-8 mb-4">
        <h2 className="font-serif text-xl">{fmtDate(selected)}</h2>
        <button onClick={() => entryForm(ctx, undefined, { date: selected })} className="quiet-link">+ Reminder</button>
      </div>
      {agenda.length ? (
        <div className="list md:grid md:grid-cols-2">
          {agenda.map((s) => (
            <button key={s.key + s.time} onClick={() => editSlot(ctx, s)} className="row w-full text-left">
              <span className="cal-habit-pip" style={{ background: s.color }} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className={`block font-medium truncate ${s.done ? "line-through text-muted/50" : ""}`}>{s.title}</span>
                <span className="block text-xs text-muted/60 mt-0.5">{s.time ? `${s.time} · ${alertText(s.alerts)}` : "Any time"}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="card empty">Nothing scheduled</div>
      )}
    </>
  );
}
