"use client";

import { fmtDate, nextReminder, ruleText, today } from "@/lib/model";
import type { Reminder } from "@/lib/types";
import { alertText, entryForm } from "../forms";
import { useYear } from "../YearContext";

type Next = ReturnType<typeof nextReminder>;

function ReminderRow({ r, next }: { r: Reminder; next: Next }) {
  const ctx = useYear();
  const title = r.title || ctx.S.habits.find((h) => h.id === r.habitId)?.title || "Reminder";
  const toggle = () => ctx.update((d) => {
    const x = d.reminders.find((y) => y.id === r.id);
    if (x) x.enabled = !x.enabled;
  });
  return (
    <li className="row">
      <button type="button" onClick={() => entryForm(ctx, r)} className={`flex-1 min-w-0 text-left ${r.enabled && next ? "" : "opacity-60"}`}>
        <span className="block font-medium leading-snug break-words">{title}</span>
        {r.note && <span className="block text-sm text-muted/70 mt-0.5 break-words whitespace-pre-line line-clamp-3">{r.note}</span>}
        <span className="block text-xs text-muted/60 mt-1">{ruleText(r)} · {alertText(r.alerts)}</span>
        {r.enabled && next && <span className="block text-xs font-semibold text-flame mt-1">Next: {next.day === today() ? "today" : fmtDate(next.day)} at {next.time}</span>}
      </button>
      {next && <button type="button" onClick={toggle} className="btn-ghost btn-sm flex-none" aria-label={`Turn ${r.enabled ? "off" : "on"} ${title}`}>{r.enabled ? "Turn off" : "Turn on"}</button>}
    </li>
  );
}

/** Important things that aren't goals or habits. */
export function Reminders() {
  const ctx = useYear();
  const { S, nav } = ctx;
  const all = S.reminders.map((r) => ({ r, next: nextReminder(r) }))
    .sort((a, b) => (a.next ? a.next.day + a.next.time : "9999").localeCompare(b.next ? b.next.day + b.next.time : "9999"));
  const groups = [
    { name: "Coming up", items: all.filter((x) => x.next && x.r.enabled) },
    { name: "Turned off", items: all.filter((x) => x.next && !x.r.enabled) },
    { name: "Finished", items: all.filter((x) => !x.next) },
  ].filter((g) => g.items.length);

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-sm text-muted/70 min-w-0 break-words">
          {S.notifyEmails.length ? `Emailed to ${S.notifyEmails.join(", ")}` : "Emails are off"} · <button type="button" onClick={() => nav("settings")} className="quiet-link">Change</button>
        </p>
        <button type="button" onClick={() => entryForm(ctx)} className="btn btn-sm whitespace-nowrap">+ Reminder</button>
      </div>
      {groups.length ? (
        <div className="space-y-7">
          {groups.map((g) => (
            <section key={g.name}>
              <h2 className="eyebrow mb-2 px-1">{g.name}</h2>
              <ul className="list">{g.items.map(({ r, next }) => <ReminderRow key={r.id} r={r} next={next} />)}</ul>
            </section>
          ))}
        </div>
      ) : <div className="card empty">No reminders yet. Add one for anything important that isn&apos;t a goal or a habit.</div>}
    </div>
  );
}
