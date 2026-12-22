"use client";

import { fmtDate, money, netWorth, pct, today } from "@/lib/model";
import { confirmModal, moneyForm } from "../forms";
import { useYear } from "../YearContext";

export function Money() {
  const ctx = useYear();
  const { S, update } = ctx;
  const nw = netWorth(S);
  const target = +S.profile.target || 1000000;
  const month = today().slice(0, 7);
  const thisMonth = S.money.filter((m) => m.date.startsWith(month)).reduce((t, m) => t + (m.type === "out" ? -m.amount : m.amount), 0);
  const list = [...S.money].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid lg:grid-cols-5 gap-6 items-start">
      <div className="lg:col-span-2 lg:sticky lg:top-28">
        <section className="card-dark lg:p-8">
          <p className="eyebrow">Net total</p>
          <p className="font-serif text-4xl lg:text-5xl mt-4">{money(S, nw)}</p>
          <div className="bar mt-6"><i style={{ width: `${pct(nw, target)}%` }} /></div>
          <p className="eyebrow mt-3">{pct(nw, target).toFixed(1)}% of {money(S, target)}</p>
        </section>
        <div className="card mt-3 flex items-baseline justify-between">
          <p className="eyebrow">This month</p>
          <p className={`font-serif text-2xl ${thisMonth < 0 ? "text-red-400" : ""}`}>{money(S, thisMonth)}</p>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => moneyForm(ctx, "in")} className="btn flex-1">+ In</button>
          <button onClick={() => moneyForm(ctx, "out")} className="btn-ghost flex-1">− Out</button>
        </div>
      </div>

      <div className="lg:col-span-3">
        <h2 className="font-serif text-xl mb-4">History</h2>
        {list.length ? (
          <div className="card divide-y divide-[var(--line)] p-0">
            {list.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{m.note || (m.type === "out" ? "Money out" : "Money in")}</p>
                  <p className="text-xs text-muted/60 mt-0.5">{fmtDate(m.date)}</p>
                </div>
                <p className={`font-serif text-lg ${m.type === "out" ? "text-red-400" : "text-flame"}`}>{m.type === "out" ? "−" : "+"}{money(S, m.amount)}</p>
                <button
                  onClick={() => confirmModal(ctx, "Delete entry?", "This entry will be removed from your total.", () => update((d) => { d.money = d.money.filter((x) => x.id !== m.id); }))}
                  className="text-muted/40 hover:text-red-400 px-1" aria-label="Delete"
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
