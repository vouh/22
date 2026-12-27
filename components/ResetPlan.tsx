"use client";

import { useEffect, useRef, useState } from "react";
import { LIMITS } from "@/lib/limits";
import { fmtDate } from "@/lib/model";
import { RESET_KINDS, RESETS_PER_YEAR, type ResetKind, type ResetRoom } from "@/lib/reset";
import { authMessage, resetInfo } from "@/lib/supabase";
import { CloseIcon } from "./icons";
import { useYear } from "./YearContext";

const KINDS: Record<ResetKind, { title: string; line: string; clears: string; keeps: string; yes: string; busy: string; done: string }> = {
  day: {
    title: "Reset day",
    line: "Back to day 1. Habit tracking ends and starts again.",
    clears: "Every habit check-in, streak and earned treat.",
    keeps: "Goals and their progress, habits, reminders and money.",
    yes: "Yes, reset my day", busy: "Resetting…", done: "It's day 1 again.",
  },
  soft: {
    title: "Soft reset",
    line: "Back to day 1 with every goal and habit at 0. None are deleted.",
    clears: "Every habit check-in, streak, earned treat, ticked goal step and money entry.",
    keeps: "Your goals, habits and reminders themselves.",
    yes: "Yes, soft reset", busy: "Resetting…", done: "It's day 1 again, and everything is at 0.",
  },
  all: {
    title: "Delete everything",
    line: "Back to day 1 with an empty plan.",
    clears: "Every goal, habit, reminder, money entry, your own categories and schedule email addresses.",
    keeps: "Only your sign-in, access code, name and design.",
    yes: "Yes, delete it all", busy: "Deleting…", done: "Your plan is empty. Welcome to day 1.",
  },
};
const RED = { background: "#b42318", color: "#fff" };

/** The Settings card that starts a reset. */
export function ResetSettings() {
  const [room, setRoom] = useState<ResetRoom | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    resetInfo().then((r) => { if (alive) { setRoom(r); setError(""); } }, () => { if (alive) setError("Couldn't check how many resets you have left."); });
    return () => { alive = false; };
  }, [attempt]);

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="eyebrow">Reset</h3>
        <p className="text-sm text-muted/60 mt-1">Start again from day 1. You can reset once a month, and {RESETS_PER_YEAR} times a year.</p>
      </div>
      {error ? <p className="text-sm font-semibold text-red-400" role="alert">{error}</p>
        : room && <p className="text-sm">{room.next ? `You can reset again from ${fmtDate(room.next)}.` : `${RESETS_PER_YEAR - room.used} of ${RESETS_PER_YEAR} resets left in ${room.year}.`}</p>}
      {error
        ? <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-sm">Try again</button>
        : <button type="button" onClick={() => setOpen(true)} disabled={!room || !!room.next} className="btn btn-sm disabled:opacity-40">Reset my plan</button>}
      {open && room && <ResetDialog room={room} onClose={() => setOpen(false)} />}
    </section>
  );
}

/** Pick a reset, read what it does, then confirm with the access code. */
function ResetDialog({ room, onClose }: { room: ResetRoom; onClose: () => void }) {
  const { resetPlan, toast } = useYear();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<ResetKind | null>(null);
  const [sure, setSure] = useState(false); // on the "Are you sure?" step
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const picked = kind && KINDS[kind];

  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => { if (sure) input.current?.focus(); }, [sure]);

  async function run() {
    if (!kind || !picked || busy) return;
    if (!sure) { setSure(true); return; }
    if (code.length !== LIMITS.accessCode) { setError("Enter your 4-number access code."); input.current?.focus(); return; }
    setBusy(true);
    setError("");
    try {
      await resetPlan(kind, code); // opens Today, which closes this
      toast(picked.done);
    } catch (err) {
      setError(authMessage(err));
      setCode("");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref} className="modal" aria-labelledby="reset-title"
      onCancel={(e) => { if (busy) e.preventDefault(); }}
      onClose={() => { if (!ref.current?.open) onClose(); }}
    >
      <form className="p-5 space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <div className="flex items-center justify-between">
          <h2 id="reset-title" className="font-serif text-xl">{!picked ? "Choose a reset" : sure ? "Are you sure?" : picked.title}</h2>
          <button type="button" onClick={onClose} disabled={busy} className="tap p-1 rounded-lg hover:bg-white/10" aria-label="Close"><CloseIcon className="w-5 h-5" /></button>
        </div>

        {!picked ? (
          <div className="grid gap-3">
            {RESET_KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)} className="text-left rounded-2xl border border-[var(--line)] p-4 hover:bg-white/10">
                <span className={`block font-semibold ${k === "all" ? "text-red-400" : ""}`}>{KINDS[k].title}</span>
                <span className="block text-sm text-muted/70 mt-1">{KINDS[k].line}</span>
              </button>
            ))}
          </div>
        ) : !sure ? (
          <>
            <p className="text-sm">{picked.line}</p>
            <dl className="text-sm space-y-3">
              <div><dt className="font-semibold text-red-400">Deleted for good</dt><dd className="mt-0.5">{picked.clears}</dd></div>
              <div><dt className="font-semibold">Kept</dt><dd className="mt-0.5">{picked.keeps}</dd></div>
            </dl>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setKind(null)} className="btn-ghost flex-1">Back</button>
              <button key="proceed" type="submit" className="btn flex-1">Proceed</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm"><b>{picked.title}:</b> {picked.line} This can&apos;t be undone.</p>
            <label className="field">
              <span>Your access code</span>
              <input
                ref={input} className="input" inputMode="numeric" autoComplete="off" maxLength={LIMITS.accessCode} placeholder="4 numbers" value={code} disabled={busy}
                aria-invalid={!!error} aria-describedby="reset-error" onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
              />
            </label>
            <p id="reset-error" className="text-sm font-semibold text-red-400 empty:hidden" role="alert">{error}</p>
            <p className="text-sm rounded-xl border border-[var(--line)] p-3">
              You can only reset once a month, and {RESETS_PER_YEAR} times a year. This is reset {room.used + 1} of {RESETS_PER_YEAR} for {room.year}. The next one opens on {fmtDate(room.after)}.
            </p>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => { setSure(false); setCode(""); setError(""); }} disabled={busy} className="btn-ghost flex-1">Back</button>
              <button key="yes" type="submit" disabled={busy} className="btn flex-1" style={RED}>{busy ? picked.busy : picked.yes}</button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}
