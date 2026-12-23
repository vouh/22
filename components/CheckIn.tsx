"use client";

import { useEffect, useRef } from "react";
import { fromKey, habitColor, scheduled, streak, today } from "@/lib/model";
import { CloseIcon } from "./icons";
import { useYear } from "./YearContext";

export function CheckInModal({ day, onClose }: { day: string; onClose: () => void }) {
  const { S, markHabit } = useYear();
  const ref = useRef<HTMLDialogElement>(null);
  const habits = S.habits.filter((h) => scheduled(h, day));
  const future = day > today();
  const label = fromKey(day).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);

  return (
    <dialog ref={ref} className="modal" onClose={() => { if (!ref.current?.open) onClose(); }}>
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Check in</p>
            <h2 className="font-serif text-xl mt-1">{label}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/10" aria-label="Close">
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        {future ? (
          <p className="text-sm text-muted/70">This day is still ahead. Check in when it arrives to keep the streak.</p>
        ) : habits.length ? (
          <div className="space-y-2">
            {habits.map((h) => {
              const done = !!h.log[day];
              const goal = S.goals.find((g) => g.id === h.goalId);
              return (
                <div key={h.id} className="card flex items-center gap-3">
                  <span className="cal-habit-pip" style={{ background: habitColor(h.id) }} aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium ${done ? "line-through text-muted/50" : ""}`}>{h.title}</p>
                    <p className="text-xs text-muted/60 mt-0.5">
                      {h.time || "Any time"}
                      {goal ? ` · ${goal.title}` : ""}
                      {` · ${streak(h)}-day streak`}
                    </p>
                  </div>
                  <div className="flex gap-1.5 flex-none">
                    <button
                      type="button"
                      onClick={() => markHabit(h.id, true, day)}
                      className={done ? "btn btn-sm" : "btn-ghost btn-sm"}
                      aria-pressed={done}
                    >Done</button>
                    <button
                      type="button"
                      onClick={() => markHabit(h.id, false, day)}
                      className="btn-ghost btn-sm"
                      aria-pressed={!done}
                    >Not yet</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card empty">No habits scheduled this day</div>
        )}
        <button type="button" onClick={onClose} className="btn w-full">Close</button>
      </div>
    </dialog>
  );
}
