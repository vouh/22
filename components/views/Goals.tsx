"use client";

import { DAY, fromKey, goalProgress, mergePlan, periodProgress, today, uid } from "@/lib/model";
import type { Goal } from "@/lib/types";
import { deleteGoal, goalForm } from "../forms";
import { TrashIcon } from "../icons";
import { useYear } from "../YearContext";

function GoalCard({ g }: { g: Goal }) {
  const ctx = useYear();
  const { S, openGoals, toggleGoal, toggleStep, update } = ctx;
  const p = goalProgress(S, g);
  const habits = S.habits.filter((h) => h.goalId === g.id);
  const open = openGoals.has(g.id);
  const doneSteps = g.steps.filter((s) => s.done).length;
  const daysLeft = g.deadline ? Math.ceil((+fromKey(g.deadline) - +fromKey(today())) / DAY) : null;
  const inGoal = (fn: (goal: Goal) => void) => update((d) => {
    const goal = d.goals.find((x) => x.id === g.id);
    if (goal) fn(goal);
  });

  return (
    <article className="card">
      <div className="flex items-start gap-2">
      <button onClick={() => toggleGoal(g.id)} className="flex-1 min-w-0 text-left" aria-expanded={open}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow mb-2 flex items-center gap-2"><i className="cal-habit-pip" style={{ background: g.color }} aria-hidden="true" />{g.category || "Goal"}</p>
            <h3 className="font-serif text-xl leading-snug">{g.title}</h3>
          </div>
          <span className="font-serif text-2xl text-flame">{Math.round(p)}%</span>
        </div>
        <div className="bar mt-5"><i style={{ width: `${p}%` }} /></div>
        <p className="text-xs text-muted/60 mt-3">
          {g.money ? "From the million tracker" : g.steps.length ? `${doneSteps}/${g.steps.length} steps` : "From its habits, last 30 days"} · {habits.length} {habits.length === 1 ? "habit" : "habits"}
          {daysLeft !== null ? ` · ${daysLeft >= 0 ? daysLeft + " days" : "Overdue"}` : ""}
        </p>
      </button>
      <button onClick={() => goalForm(ctx, g)} className="btn-ghost btn-sm flex-none" aria-label={`Edit ${g.title}`} title="Edit goal">
        Edit
      </button>
      <button onClick={() => deleteGoal(ctx, g)} className="-mr-1 p-1.5 rounded-lg text-red-400/80 hover:text-red-400 hover:bg-white/10" aria-label={`Delete ${g.title}`} title="Delete goal">
        <TrashIcon className="w-4 h-4" />
      </button>
      </div>

      {open && (
        <div className="mt-5 border-t border-[var(--line)] pt-5">
          {g.why && <p className="font-serif italic text-muted/80 mb-4">{g.why}</p>}
          {habits.length > 0 && (
            <ul className="space-y-1.5 mb-5 text-sm">
              {habits.map((h) => <li key={h.id} className="flex justify-between gap-3"><span>{h.title}</span><span className="text-xs text-muted/60 flex-none">{periodProgress(h).label}</span></li>)}
            </ul>
          )}
          <p className="text-xs text-muted/60 mb-3">Click a step to edit it. Press Enter or click away to save.</p>
          <ol className="space-y-2">
            {g.steps.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2">
                <input type="checkbox" checked={s.done} onChange={() => toggleStep(g.id, s.id)} className="w-5 h-5 accent-flame" aria-label={`Step ${i + 1}`} />
                <input
                  key={s.text} defaultValue={s.text} aria-label={`Step ${i + 1} text`} title="Click to edit"
                  className={`flex-1 min-w-0 bg-transparent text-sm rounded-md px-1.5 py-1 -mx-1.5 outline-none border border-transparent hover:border-[var(--line)] focus:border-flame focus:no-underline ${s.done ? "line-through text-muted/50" : ""}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") { e.currentTarget.value = s.text; e.currentTarget.blur(); }
                  }}
                  onBlur={(e) => {
                    const text = e.currentTarget.value.trim();
                    if (!text) { e.currentTarget.value = s.text; return; }
                    if (text !== s.text) inGoal((x) => { x.steps.find((y) => y.id === s.id)!.text = text; });
                  }}
                />
                <button
                  onClick={() => i > 0 && inGoal((x) => { [x.steps[i - 1], x.steps[i]] = [x.steps[i], x.steps[i - 1]]; })}
                  className="text-muted/40 hover:text-cream px-1" aria-label="Move up"
                >↑</button>
                <button onClick={() => inGoal((x) => { x.steps = x.steps.filter((y) => y.id !== s.id); })} className="text-muted/40 hover:text-red-400 px-1" aria-label="Delete step">✕</button>
              </li>
            ))}
          </ol>
          <form
            className="flex gap-2 mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
              const text = input.value.trim();
              if (!text) return;
              inGoal((x) => { x.steps.push({ id: uid(), text, done: false }); });
              input.value = "";
              input.focus();
            }}
          >
            <input name="text" className="input text-sm" placeholder="Add a step" required />
            <button className="btn btn-sm">Add</button>
          </form>
          <div className="flex gap-2 mt-4">
            <button onClick={() => goalForm(ctx, g)} className="btn-ghost btn-sm flex-1">Edit</button>
            <button
              onClick={() => deleteGoal(ctx, g)}
              className="btn-ghost btn-sm text-red-400"
            >Delete</button>
          </div>
        </div>
      )}
    </article>
  );
}

/** Adds goals and habits from a plan file (see mergePlan). */
function ImportPlan() {
  const { update, toast, openCheckIn } = useYear();
  return (
    <label className="quiet-link cursor-pointer focus-within:underline">
      Import plan
      <input
        type="file" accept="application/json,.json" className="sr-only"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          try {
            const plan: unknown = JSON.parse(await file.text());
            let added = { goals: 0, habits: 0 };
            update((d) => { added = mergePlan(d, plan); });
            toast(added.goals || added.habits ? `Added ${added.goals} goals and ${added.habits} habits.` : "That plan is already here.");
            if (added.habits) openCheckIn();
          } catch { toast("That file isn't a 22 plan."); }
          input.value = "";
        }}
      />
    </label>
  );
}

export function Goals() {
  const ctx = useYear();
  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-6">
        <p className="eyebrow">{ctx.S.goals.length} {ctx.S.goals.length === 1 ? "goal" : "goals"}</p>
        <div className="flex items-center gap-4">
          <ImportPlan />
          <button onClick={() => goalForm(ctx)} className="btn btn-sm whitespace-nowrap">+ New goal</button>
        </div>
      </div>
      {ctx.S.goals.length ? (
        <div className="grid md:grid-cols-2 gap-4 items-start">{ctx.S.goals.map((g) => <GoalCard key={g.id} g={g} />)}</div>
      ) : (
        <div className="card empty">No goals yet</div>
      )}
    </>
  );
}
