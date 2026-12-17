"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { ThemeToggle } from "@/components/Theme";

type AdminData = {
  admins: { user_id: string; email: string; created_at: string }[];
  goals: { id: string; title: string; details: string; deadline: string | null }[];
  reminders: { id: string; title: string; details: string; recipient_email: string; time: string; timezone: string; days: number[]; enabled: boolean; last_sent_at: string | null }[];
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = useCallback(async () => (await supabase?.auth.getSession())?.data.session?.access_token || "", []);
  const load = useCallback(async () => {
    const t = await token();
    if (!t) { setError("Sign in with an administrator account to continue."); return; }
    const response = await fetch("/api/admin", { headers: { Authorization: `Bearer ${t}` } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not load dashboard.");
    setData(body); setError("");
  }, [token]);
  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try { await load(); }
      catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load dashboard."); }
    };
    void initialize();
    return () => { active = false; };
  }, [load]);

  async function action(payload: Record<string, unknown>, method = "POST") {
    setBusy(true); setError("");
    try {
      const t = await token();
      const response = await fetch("/api/admin", { method, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Request failed.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen px-5 py-8 sm:px-10 max-w-5xl mx-auto">
    <header className="flex items-center justify-between gap-4 mb-8">
      <div><p className="text-gold text-sm font-semibold">22 · CONTROL ROOM</p><h1 className="text-3xl font-extrabold mt-1">Admin dashboard</h1><p className="text-muted/70 mt-2">Manage admins, goals, daily plans, and email reminders.</p></div>
      <div className="flex items-center gap-2"><ThemeToggle className="btn-ghost btn-sm"/><Link href="/" className="btn-ghost btn-sm">← Main app</Link></div>
    </header>
    {error && <div role="alert" className="card border-red-400/30 text-red-200 mb-5">{error}{error.includes("administrator") && <> <Link className="underline" href="/">Go to sign in</Link></>}</div>}
    {!data ? <div className="card">Loading admin dashboard… If this is the first setup, run the SQL in <code>supabase/schema.sql</code> and add your first admin.</div> : <div className="grid gap-5">
      <section className="card"><h2 className="text-xl font-bold">Administrators</h2><p className="text-sm text-muted/70 mt-1">Invite new admins. They set their password from the invitation email.</p>
        <form className="flex flex-col sm:flex-row gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void action({ action: "invite", email: f.get("email") }); e.currentTarget.reset(); }}>
          <input className="input flex-1" name="email" type="email" required placeholder="admin@example.com"/><button className="btn btn-sm" disabled={busy}>Invite admin</button>
        </form>
        <div className="mt-4 divide-y divide-white/10">{data.admins.map((a) => <div key={a.user_id} className="py-3 flex items-center justify-between gap-3 text-sm"><span>{a.email}</span><div className="flex gap-3"><button className="text-gold" onClick={() => void action({ action: "reset", email: a.email })}>Send password reset</button><button className="text-red-300" onClick={() => { if (confirm(`Remove admin access for ${a.email}?`)) void action({ user_id: a.user_id }, "DELETE"); }}>Remove</button></div></div>)}</div>
      </section>
      <div className="grid md:grid-cols-2 gap-5">
        <section className="card"><h2 className="text-xl font-bold">Goals & deadlines</h2>
          <form className="grid gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void action({ action: "goal", title: f.get("title"), details: f.get("details"), deadline: f.get("deadline") }); e.currentTarget.reset(); }}>
            <input className="input" name="title" required placeholder="Goal title"/><textarea className="input" name="details" placeholder="Notes or success measure"/><label className="field"><span>Deadline</span><input className="input" name="deadline" type="date"/></label><button className="btn btn-sm justify-self-start" disabled={busy}>Add goal</button>
          </form>
          <div className="mt-4 space-y-2">{data.goals.map((g) => <div className="rounded-xl bg-black/20 p-3 flex justify-between gap-2" key={g.id}><div><b>{g.title}</b><p className="text-xs text-muted/70">{g.deadline || "No deadline"}{g.details ? ` · ${g.details}` : ""}</p></div><button className="text-red-300" onClick={() => void action({ action: "remove", kind: "goal", id: g.id })}>Delete</button></div>)}</div>
        </section>
        <section className="card"><h2 className="text-xl font-bold">Daily activities & email reminders</h2><p className="text-sm text-muted/70 mt-1">Choose the days, local time, and inbox for each reminder.</p>
          <form className="grid gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void action({ action: "reminder", title: f.get("title"), details: f.get("details"), email: f.get("email"), time: f.get("time"), timezone: f.get("timezone"), days: f.getAll("days").map(Number) }); }}>
            <input className="input" name="title" required placeholder="Activity or reminder"/><input className="input" name="details" placeholder="Details (optional)"/><input className="input" name="email" type="email" placeholder="Recipient email (defaults to your account)"/><div className="grid grid-cols-2 gap-2"><label className="field"><span>Time</span><input className="input" name="time" type="time" required defaultValue="08:00"/></label><label className="field"><span>Time zone</span><input className="input" name="timezone" required defaultValue="Africa/Nairobi"/></label></div>
            <div className="flex flex-wrap gap-3">{DAYS.map((d, i) => <label key={d} className="text-xs"><input type="checkbox" name="days" value={i} defaultChecked/> {d}</label>)}</div><button className="btn btn-sm justify-self-start" disabled={busy}>Schedule reminder</button>
          </form>
          <div className="mt-4 space-y-2">{data.reminders.map((r) => <div className="rounded-xl bg-black/20 p-3" key={r.id}><div className="flex justify-between gap-2"><b>{r.title}</b><div className="flex gap-2"><button className="text-gold text-sm" onClick={() => void action({ action: "toggle", id: r.id, enabled: !r.enabled })}>{r.enabled ? "On" : "Off"}</button><button className="text-red-300" onClick={() => void action({ action: "remove", kind: "reminder", id: r.id })}>Delete</button></div></div><p className="text-xs text-muted/70 mt-1">{r.time} {r.timezone} · {r.days.map((d) => DAYS[d]).join(", ")} · {r.recipient_email}</p></div>)}</div>
        </section>
      </div>
    </div>}
  </main>;
}
