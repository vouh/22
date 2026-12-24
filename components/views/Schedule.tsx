"use client";

import { useState, type CSSProperties } from "react";
import { addDays, colorOf, dayList, emailsOn, fmtDate, fromKey, slotsOn, today, toMinutes, weekStart, type Slot } from "@/lib/model";
import { notifPermission } from "@/lib/notify";
import { alertText, deleteEntry, editSlot, entryForm } from "../forms";
import { useYear } from "../YearContext";

const HOUR_PX = 56;
const BLOCK_MIN = 30; // habits have no length, so every block is drawn as half an hour

const tint = (color: string) => ({ "--c": color }) as CSSProperties;

/** Side-by-side lanes for blocks that overlap, like Google Calendar. */
function layout(slots: Slot[]) {
  const placed: { slot: Slot; start: number; lane: number; lanes: number }[] = [];
  let group: typeof placed = [];
  let groupEnd = -1;
  const close = () => { const lanes = Math.max(0, ...group.map((p) => p.lane + 1)); for (const p of group) p.lanes = lanes; group = []; };
  for (const slot of slots) {
    const start = toMinutes(slot.time);
    if (start >= groupEnd) close();
    let lane = 0;
    while (group.some((p) => p.lane === lane && p.start + BLOCK_MIN > start)) lane++;
    const p = { slot, start, lane, lanes: 1 };
    group.push(p);
    placed.push(p);
    groupEnd = Math.max(groupEnd, start + BLOCK_MIN);
  }
  close();
  return placed;
}

function Delivery() {
  const { S, nav, askPermission } = useYear();
  const perm = notifPermission();
  const emails = S.notifyEmails.length;
  return (
    <div className="card mt-6 grid sm:grid-cols-2 gap-4 sm:divide-x divide-[var(--line)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Browser</p>
          <p className="text-sm mt-1.5">{({ granted: "On", denied: "Blocked in browser settings", default: "Off", unsupported: "Not supported" } as Record<string, string>)[perm]}</p>
        </div>
        {perm === "default" && <button onClick={() => askPermission(true)} className="btn btn-sm">Turn on</button>}
      </div>
      <div className="flex items-center justify-between gap-3 sm:pl-4">
        <div>
          <p className="eyebrow">Email</p>
          <p className="text-sm mt-1.5">{emails ? `${emails} ${emails === 1 ? "address" : "addresses"} · up to ${emailsOn(S, today())} emails today` : "No addresses"}</p>
        </div>
        <button onClick={() => nav("settings")} className="quiet-link">Manage</button>
      </div>
    </div>
  );
}

export function Schedule() {
  const ctx = useYear();
  const { S, update } = ctx;
  const now = today();
  const [selected, setSelected] = useState(now);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(selected), i));
  const days = week.map((k) => ({ k, slots: slotsOn(S, k) }));
  const timed = days.flatMap((d) => d.slots.filter((s) => s.time).map((s) => Math.floor(toMinutes(s.time) / 60)));
  const first = Math.min(6, ...timed);
  const last = Math.max(21, ...timed); // the last hour shown
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const anyTime = days.some((d) => d.slots.some((s) => !s.time));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <button className="cal-nav" onClick={() => setSelected(addDays(selected, -7))} aria-label="Previous week">‹</button>
        <button className="btn-ghost btn-sm" onClick={() => setSelected(now)}>Today</button>
        <button className="cal-nav" onClick={() => setSelected(addDays(selected, 7))} aria-label="Next week">›</button>
        <h2 className="font-serif text-lg ml-1">{fromKey(week[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – {fmtDate(week[6])}</h2>
        <button onClick={() => entryForm(ctx)} className="btn btn-sm whitespace-nowrap ml-auto">+ Reminder</button>
      </div>

      <section className="card wk">
        <div className="wk-row wk-days">
          <span className="max-md:hidden" />
          {week.map((k) => (
            <button key={k} onClick={() => setSelected(k)} className={`wk-head ${k === now ? "today" : ""} ${k === selected ? "selected" : ""}`} aria-pressed={k === selected} aria-label={fmtDate(k)}>
              <span>{fromKey(k).toLocaleDateString(undefined, { weekday: "short" })}</span>
              <b>{fromKey(k).getDate()}</b>
            </button>
          ))}
        </div>

        {/* Phones: the chosen day as a readable list */}
        <ul className="md:hidden wk-list">
          {slotsOn(S, selected).map((s) => (
            <li key={s.key + s.time}>
              <button onClick={() => editSlot(ctx, s)} className="row w-full text-left">
                <span className="w-12 flex-none text-sm font-semibold text-flame">{s.time || "Any"}</span>
                <i className="cal-habit-pip" style={{ background: s.color }} aria-hidden="true" />
                <span className={`flex-1 min-w-0 text-sm font-medium leading-snug ${s.done ? "line-through text-muted/50" : ""}`}>{s.title}</span>
              </button>
            </li>
          ))}
          {!slotsOn(S, selected).length && <li className="empty">Nothing scheduled</li>}
        </ul>

        {anyTime && (
          <div className="wk-row wk-any">
            <span className="wk-hour">Any</span>
            {days.map(({ k, slots }) => (
              <div key={k} className={`wk-day ${k === selected ? "selected" : ""}`}>
                {slots.filter((s) => !s.time).map((s) => (
                  <button key={s.key} onClick={() => editSlot(ctx, s)} className={`cal-chip ${s.done ? "done" : ""}`} style={tint(s.color)} title={s.title}>{s.title}</button>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="wk-row">
          <div>{hours.map((h) => <div key={h} className="wk-hour" style={{ height: HOUR_PX }}>{String(h).padStart(2, "0")}:00</div>)}</div>
          {days.map(({ k, slots }) => (
            <div key={k} className={`wk-day ${k === selected ? "selected" : ""}`}>
              {hours.map((h) => {
                const time = `${String(h).padStart(2, "0")}:00`;
                return (
                  // Pointer shortcut only; keyboard users have the "+ Reminder" button.
                  <button key={h} tabIndex={-1} className="wk-cell" style={{ height: HOUR_PX }} aria-label={`Add reminder ${fmtDate(k)} ${time}`}
                    onClick={() => entryForm(ctx, undefined, { date: k, time })} />
                );
              })}
              {layout(slots.filter((s) => s.time)).map(({ slot, start, lane, lanes }) => (
                <button
                  key={slot.key + slot.time} onClick={() => editSlot(ctx, slot)} className={`wk-block ${slot.done ? "done" : ""}`} title={`${slot.time} ${slot.title}`}
                  style={{ ...tint(slot.color), top: ((start - first * 60) / 60) * HOUR_PX, height: (BLOCK_MIN / 60) * HOUR_PX - 2, left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 2px)` }}
                ><b>{slot.time}</b> {slot.title}</button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <Delivery />

      <h2 className="font-serif text-xl mt-10 mb-4">Reminders</h2>
      {S.reminders.length ? (
        <div className="grid md:grid-cols-2 gap-3">
          {S.reminders.map((r) => {
            const habit = S.habits.find((h) => h.id === r.habitId);
            const title = r.title || habit?.title || "Reminder";
            return (
              <div key={r.id} className="card flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="cal-habit-pip" style={{ background: habit ? colorOf(S, habit) : r.color }} aria-hidden="true" />
                <p className={`font-serif text-2xl flex-none ${r.enabled ? "text-flame" : "text-muted/40"}`}>{r.time}</p>
                <div className="flex-1 min-w-[9rem]">
                  <p className={`font-medium truncate ${r.enabled ? "" : "text-muted/40"}`}>{title}</p>
                  <p className="text-xs text-muted/60 mt-0.5">
                    {r.date ? fmtDate(r.date) : dayList(r.days)} · {alertText(r.alerts)}{habit && habit.title !== title ? ` · ${habit.title}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => update((d) => { const x = d.reminders.find((y) => y.id === r.id)!; x.enabled = !x.enabled; })}
                  className="btn-ghost btn-sm" aria-pressed={r.enabled} aria-label={`${title} alerts`}
                >{r.enabled ? "On" : "Off"}</button>
                <button onClick={() => entryForm(ctx, r)} className="text-muted/60 hover:text-cream w-10 h-10" aria-label={`Edit ${title}`}>✎</button>
                <button onClick={() => deleteEntry(ctx, r)} className="text-muted/60 hover:text-red-400 w-10 h-10" aria-label={`Delete ${title}`}>✕</button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card empty">No extra reminders. Habits with a time already show above.</div>
      )}
    </>
  );
}
