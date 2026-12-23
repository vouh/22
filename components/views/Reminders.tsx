"use client";

import { dayList, fmtDate } from "@/lib/model";
import { notifPermission } from "@/lib/notify";
import { reminderForm } from "../forms";
import { useYear } from "../YearContext";

function Delivery() {
  const { S, nav, askPermission } = useYear();
  const perm = notifPermission();
  const emails = S.notifyEmails.length;
  return (
    <div className="card mb-6 grid sm:grid-cols-2 gap-4 sm:divide-x divide-[var(--line)]">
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
          <p className="text-sm mt-1.5">{emails ? `${emails} ${emails === 1 ? "address" : "addresses"}` : "No addresses"}</p>
        </div>
        <button onClick={() => nav("settings")} className="quiet-link">Manage</button>
      </div>
    </div>
  );
}

export function Reminders() {
  const ctx = useYear();
  const { S, update } = ctx;
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-6">
        <p className="eyebrow">{S.reminders.length} {S.reminders.length === 1 ? "reminder" : "reminders"}</p>
        <button onClick={() => reminderForm(ctx)} className="btn btn-sm whitespace-nowrap">+ New reminder</button>
      </div>
      <Delivery />
      {S.reminders.length ? (
        <div className="grid md:grid-cols-2 gap-3">
          {S.reminders.map((r) => (
            <div key={r.id} className="card flex items-center gap-3">
              <p className={`font-serif text-2xl w-20 flex-none ${r.enabled ? "text-flame" : "text-muted/40"}`}>{r.time}</p>
              <div className="flex-1 min-w-0">
                <p className={`font-medium truncate ${r.enabled ? "" : "text-muted/40"}`}>{r.title}</p>
                <p className="text-xs text-muted/60 mt-0.5">{r.date ? fmtDate(r.date) : dayList(r.days)}</p>
              </div>
              <button
                onClick={() => update((d) => { const x = d.reminders.find((y) => y.id === r.id)!; x.enabled = !x.enabled; })}
                className="btn-ghost btn-sm" aria-pressed={r.enabled}
              >{r.enabled ? "On" : "Off"}</button>
              <button onClick={() => reminderForm(ctx, r)} className="text-muted/60 hover:text-cream px-1" aria-label={`Edit ${r.title}`}>✎</button>
              <button onClick={() => update((d) => { d.reminders = d.reminders.filter((x) => x.id !== r.id); })} className="text-muted/40 hover:text-red-400 px-1" aria-label={`Delete ${r.title}`}>✕</button>
            </div>
          ))}
        </div>
      ) : (
        <div className="card empty">No reminders yet</div>
      )}
    </>
  );
}
