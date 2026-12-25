"use client";

import { fmtDate, money, moneyTotals, pct, targetOf, today } from "@/lib/model";
import { confirmModal, moneyForm, targetForm } from "../forms";
import { useYear } from "../YearContext";

/** Cumulative earnings to reach by the end of each quarter of 2027, as a share of the target. */
const MILESTONES = [["Q1 · March", .25], ["Q2 · June", .5], ["Q3 · September", .75], ["Q4 · December", 1]] as const;

export function Money() {
  const ctx = useYear();
  const { S, user, update } = ctx;
  const { earned, spent, saved, net } = moneyTotals(S);
  const target = targetOf(S);
  const thisMonth = moneyTotals(S, today().slice(0, 7)).net;
  const list = [...S.money].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid lg:grid-cols-5 gap-6 items-start">
      <div className="lg:col-span-2 lg:sticky lg:top-28">
        <section className="card-dark lg:p-8">
          <p className="eyebrow">Total earned · target 31 Dec 2027</p>
          <p className="font-serif text-4xl lg:text-5xl mt-4">{money(S, earned)}</p>
          <div className="bar mt-6"><i style={{ width: `${pct(earned, target)}%` }} /></div>
          <p className="eyebrow mt-3">{pct(earned, target).toFixed(1)}% of {money(S, target)}</p>
          {!user.owner && <button onClick={() => targetForm(ctx)} className="btn-ghost btn-sm mt-4">Set target</button>}
        </section>
        <dl className="card mt-3 space-y-3">
          {([["Expenses", spent], ["Left after expenses", net], ["Saved", saved], ["This month, after expenses", thisMonth]] as const).map(([label, n]) => (
            <div key={label} className="flex items-baseline justify-between gap-3">
              <dt className="text-sm text-muted/70">{label}</dt>
              <dd className={`font-serif text-xl ${n < 0 ? "text-red-400" : ""}`}>{money(S, n)}</dd>
            </div>
          ))}
        </dl>
        <ol className="card mt-3 space-y-4">
          {MILESTONES.map(([label, share]) => (
            <li key={label}>
              <div className="flex justify-between gap-3 text-sm"><span>{label}</span><span className={earned >= target * share ? "text-flame font-semibold" : ""}>{earned >= target * share ? "✓ " : ""}{money(S, target * share)}</span></div>
              <div className="bar mt-2"><i style={{ width: `${pct(earned, target * share)}%` }} /></div>
            </li>
          ))}
        </ol>
        <div className="flex gap-2 mt-4">
          <button onClick={() => moneyForm(ctx, "in")} className="btn btn-sm flex-1">+ Earned</button>
          <button onClick={() => moneyForm(ctx, "out")} className="btn-ghost btn-sm flex-1">− Expense</button>
          <button onClick={() => moneyForm(ctx, "save")} className="btn-ghost btn-sm flex-1">Saved</button>
        </div>
      </div>

      <div className="lg:col-span-3">
        <h2 className="font-serif text-xl mb-4">History</h2>
        {list.length ? (
          <div className="card divide-y divide-[var(--line)] p-0">
            {list.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{m.note || { in: "Earned", out: "Expense", save: "Saved" }[m.type]}</p>
                  <p className="text-xs text-muted/60 mt-0.5">{fmtDate(m.date)}{m.type === "save" ? " · Saved" : ""}</p>
                </div>
                <p className={`font-serif text-lg ${{ in: "text-flame", out: "text-red-400", save: "" }[m.type]}`}>{{ in: "+", out: "−", save: "" }[m.type]}{money(S, m.amount)}</p>
                <button
                  onClick={() => confirmModal(ctx, "Delete entry?", "This entry will be removed from your total.", () => update((d) => { d.money = d.money.filter((x) => x.id !== m.id); }))}
                  className="text-muted/60 hover:text-red-400 w-10 h-10 -mr-3 flex-none" aria-label="Delete"
                >✕</button>
              </div>
            ))}
          </div>
        ) : (
          <div className="card empty">No entries yet</div>
        )}
      </div>
    </div>
  );
}
