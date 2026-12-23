"use client";

import { useMemo, useState } from "react";
import {
  DAYS, dayScore, fmtDate, fromKey, habitColor, monthGrid, monthLabel,
  scheduled, shiftMonth, today,
} from "@/lib/model";
import { useYear } from "../YearContext";

export function Calendar() {
  const { S } = useYear();
  const now = today();
  const [month, setMonth] = useState(() => now.slice(0, 7));
  const [selected, setSelected] = useState(now);
  const cells = useMemo(() => monthGrid(month), [month]);

  const goMonth = (n: number) => {
    const next = shiftMonth(month, n);
    setMonth(next);
    setSelected(next === now.slice(0, 7) ? now : `${next}-01`);
  };

  return (
    <section className="card cal-board">
      <div className="flex items-center gap-2 mb-5">
        <button className="cal-nav" onClick={() => goMonth(-1)} aria-label="Previous month">‹</button>
        <h2 className="font-serif text-xl lg:text-2xl min-w-[10rem] text-center">{monthLabel(month)}</h2>
        <button className="cal-nav" onClick={() => goMonth(1)} aria-label="Next month">›</button>
      </div>

      {S.habits.length > 0 && (
        <div className="cal-legend mb-4">
          {S.habits.map((h) => (
            <span key={h.id}><i className="cal-dot" style={{ background: habitColor(h.id) }} /> {h.title}</span>
          ))}
        </div>
      )}

      <div className="cal-weekdays">
        {DAYS.map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="cal-grid">
        {cells.map(({ key, inMonth }) => {
          const due = S.habits.filter((h) => scheduled(h, key));
          const score = dayScore(S, key);
          return (
            <button
              key={key}
              onClick={() => { setSelected(key); if (!inMonth) setMonth(key.slice(0, 7)); }}
              className={`cal-day ${inMonth ? "" : "out"} ${key === now ? "today" : ""} ${key === selected ? "selected" : ""}`}
              aria-pressed={key === selected}
              aria-label={`${fmtDate(key)}${score.due ? `, ${score.done} of ${score.due} habits` : ""}`}
            >
              <span className="cal-num">{fromKey(key).getDate()}</span>
              <span className="cal-marks" aria-hidden="true">
                {due.map((h) => (
                  <i
                    key={h.id}
                    className={`cal-dot ${h.log[key] ? "on" : "miss"}`}
                    style={{ background: h.log[key] ? habitColor(h.id) : "transparent", borderColor: habitColor(h.id) }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
