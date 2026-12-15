"use client";

import { fmtDate, money, netWorth, pct, today, yearInfo } from "@/lib/model";
import { confirmModal, moneyForm } from "../forms";
import { useYear } from "../YearContext";

export function Money() {
  const ctx = useYear();
  const { S, update } = ctx;
  const nw = netWorth(S);
  const target = +S.profile.target || 1000000;
  const monthsLeft = Math.max(1, yearInfo(S).left / 30.44);
  const perMonth = Math.max(0, (target - nw) / monthsLeft);
  const month = today().slice(0, 7);
  const thisMonth = S.money.filter((m) => m.date.startsWith(month)).reduce((t, m) => t + (m.type === "out" ? -m.amount : m.amount), 0);
  const list = [...S.money].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="grid lg:grid-cols-5 gap-6 items-start">
      <div className="lg:col-span-2 lg:sticky lg:top-6">
        <section className="card-dark lg:p-7">
          <p className="text-gold/80 text-sm font-semibold">Net total</p>
          <p className="text-4xl font-extrabold tracking-tight">{money(S, nw)}</p>
          <div className="bar mt-3"><i style={{ width: `${pct(nw, target)}%` }} /></div>
          <p className="text-xs text-gold/70 mt-2 font-medium">{money(S, Math.max(0, target - nw))} to go · {pct(nw, target).toFixed(2)}%</p>
        </section>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="card">
            <p className="text-xs font-semibold text-muted/70">This month</p>
            <p className={`text-xl font-extrabold ${thisMonth < 0 ? "text-red-400" : ""}`}>{money(S, thisMonth)}</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-muted/70">Needed / month</p>
            <p className="text-xl font-extrabold text-flame">{money(S, perMonth)}</p>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => moneyForm(ctx, "in")} className="btn flex-1">+ Money in</button>
          <button onClick={() => moneyForm(ctx, "out")} className="btn-ghost flex-1">− Money out</button>
        </div>
      </div>

      <div className="lg:col-span-3">
        <h3 className="text-lg font-bold mb-3">History</h3>
        {list.length ? (
          <div className="card divide-y divide-cream/5 p-0">
            {list.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{m.note || (m.type === "out" ? "Money out" : "Money in")}</p>
                  <p className="text-xs text-muted/70">{fmtDate(m.date)}</p>
                </div>
                <p className={`font-bold ${m.type === "out" ? "text-red-400" : "text-flame"}`}>{m.type === "out" ? "−" : "+"}{money(S, m.amount)}</p>
                <button
                  onClick={() => confirmModal(ctx, "Delete entry?", "This entry will be removed from your total.", () => update((d) => { d.money = d.money.filter((x) => x.id !== m.id); }))}
                  className="text-muted/40 hover:text-red-400 px-1" aria-label="Delete"
                >✕</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted/70">Log what you earn, save and invest. Every entry moves the bar.</p>
        )}
      </div>
    </div>
  );
}
