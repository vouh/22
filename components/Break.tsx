"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, fmtDate, today, yearInfo } from "@/lib/model";
import { BREAK_MAX, endAfter, endBreak, startBreak } from "@/lib/pause";
import { CloseIcon } from "./icons";
import { useYear } from "./YearContext";

/** Opens the "Take a break" box, or carries on when the plan is already paused. */
export function BreakButton({ className = "btn-ghost btn-sm" }: { className?: string }) {
  const { S, update, toast } = useYear();
  const [open, setOpen] = useState(false);

  const carryOn = () => {
    const next = update((d) => endBreak(d, today()));
    toast(`Welcome back. You're on day ${yearInfo(next).day}, and your 365 days end on ${endAfter(next)}.`);
  };
  if (S.profile.pausedAt) return <button type="button" onClick={carryOn} className={className}>Continue my plan</button>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>Take a break</button>
      {open && <BreakDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/** Shown on every page while the plan is paused. */
export function BreakBanner() {
  const { S } = useYear();
  const { pausedAt, pauseUntil } = S.profile;
  if (!pausedAt) return null;
  return (
    <section className="card mb-6 flex flex-wrap items-center justify-between gap-3" role="status">
      <div className="min-w-0">
        <p className="font-semibold">Your plan is paused on day {yearInfo(S).day}</p>
        <p className="text-sm text-muted/70 mt-0.5">{pauseUntil ? `It starts again on ${fmtDate(pauseUntil)}.` : "It stays paused until you continue."} Your 365 days now end on {endAfter(S)}{pauseUntil ? "." : ", one day later for each day you're away."}</p>
      </div>
      <BreakButton className="btn btn-sm" />
    </section>
  );
}

function BreakDialog({ onClose }: { onClose: () => void }) {
  const { S, update, toast } = useYear();
  const ref = useRef<HTMLDialogElement>(null);
  const [timed, setTimed] = useState(false);
  const [text, setText] = useState("3");
  const [error, setError] = useState("");
  const { day } = yearInfo(S);
  const days = /^\d+$/.test(text) && +text >= 1 && +text <= BREAK_MAX ? +text : 0;

  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);

  function proceed() {
    if (timed && !days) { setError(`Enter a number of days from 1 to ${BREAK_MAX}.`); return; }
    update((d) => startBreak(d, today(), timed ? addDays(today(), days) : ""));
    toast(`Your plan is paused on day ${day}. Enjoy your break.`);
    onClose();
  }

  return (
    <dialog ref={ref} className="modal" aria-labelledby="break-title" onClose={() => { if (!ref.current?.open) onClose(); }}>
      <form className="p-5 space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); proceed(); }}>
        <div className="flex items-center justify-between">
          <h2 id="break-title" className="font-serif text-xl">Take a break</h2>
          <button type="button" onClick={onClose} className="tap p-1 rounded-lg hover:bg-white/10" aria-label="Close"><CloseIcon className="w-5 h-5" /></button>
        </div>
        <ul className="text-sm space-y-2 list-disc pl-5">
          <li>You stay on day {day}, and carry on from day {day} when you&apos;re back.</li>
          <li>Habits and reminders stop. Your streaks are safe and nothing counts as missed.</li>
          <li>Your end date and goal deadlines move later by the days you&apos;re away, so your goals take longer to reach.</li>
          <li>Reminders set for a date during the break won&apos;t be sent.</li>
        </ul>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold mb-2">How long?</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="length" className="w-5 h-5 accent-flame" checked={!timed} onChange={() => setTimed(false)} />Until I turn it back on</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="length" className="w-5 h-5 accent-flame" checked={timed} onChange={() => setTimed(true)} />For a number of days</label>
          {timed && <input className="input" inputMode="numeric" maxLength={3} aria-label="Number of days" aria-invalid={!!error} aria-describedby="break-error" value={text} onChange={(e) => { setText(e.target.value.replace(/\D/g, "")); setError(""); }} />}
          <p id="break-error" className="text-sm font-semibold text-red-400 empty:hidden" role="alert">{error}</p>
        </fieldset>
        <div className="text-sm rounded-xl border border-[var(--line)] p-3 space-y-1" aria-live="polite">
          <p>Your 365 days end on <b>{endAfter(S)}</b> now.</p>
          {timed
            ? days > 0 && <p>With this break they end on <b>{endAfter(S, days)}</b>. You&apos;re back on {fmtDate(addDays(today(), days))}.</p>
            : <p>That moves one day later for each day you&apos;re away. A 3-day break would make it <b>{endAfter(S, 3)}</b>.</p>}
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
          <button type="submit" className="btn flex-1">Proceed</button>
        </div>
      </form>
    </dialog>
  );
}
