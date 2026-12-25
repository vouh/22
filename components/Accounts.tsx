"use client";

import { useEffect, useState } from "react";
import { addAccount, authMessage, deleteAccount, listAccounts, suspendAccount } from "@/lib/supabase";
import type { Account } from "@/lib/types";
import { Field } from "./forms";
import { useYear } from "./YearContext";

const STATUS: Record<Account["status"], string> = { new: "Hasn't set a password yet", active: "Active", suspended: "Suspended" };

/** A random starter password without look-alike characters. */
const tempPassword = () => {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => chars[n % chars.length]).join("");
};

/** Owner only: add, suspend and delete accounts. The server checks the owner again on every call. */
export function Accounts() {
  const { openModal, toast } = useYear();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState(tempPassword);
  const [details, setDetails] = useState(""); // sign-in details to pass on, shown once

  useEffect(() => {
    let alive = true;
    listAccounts().then((a) => { if (alive) setAccounts(a); }, (err) => { if (alive) setError(authMessage(err)); });
    return () => { alive = false; };
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError(authMessage(err)); } finally { setBusy(false); }
  }

  const add = (form: HTMLFormElement) => run(async () => {
    const fd = new FormData(form);
    const made = await addAccount({ name: String(fd.get("name")).trim(), email: String(fd.get("email")).trim(), password });
    setAccounts((list) => [...(list ?? []), made]);
    setDetails(`Hi ${made.name}, here is your Mustar Plan account.\n\nOpen: ${location.origin}\nEmail: ${made.email}\nTemporary password: ${password}\n\nTap “Dashboard” and sign in with these. We'll email you a sign-in code, then you choose your own password. After that you get your own 4-number access code.`);
    form.reset();
    setPassword(tempPassword());
  });

  const suspend = (a: Account) => run(async () => {
    const next = await suspendAccount(a.id, a.status !== "suspended");
    setAccounts((list) => list?.map((x) => (x.id === a.id ? next : x)) ?? null);
    toast(next.status === "suspended" ? "Account suspended." : "Account restored.");
  });

  const remove = (a: Account) => openModal({
    title: "Delete account",
    body: <p>Delete {a.name || a.email} and all of their goals, habits and reminders? This can&apos;t be undone.</p>,
    okLabel: "Delete account",
    danger: true,
    submit: () => {
      void run(async () => {
        await deleteAccount(a.id);
        setAccounts((list) => list?.filter((x) => x.id !== a.id) ?? null);
        toast("Account deleted.");
      });
    },
  });

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="eyebrow">People</h3>
        <p className="text-sm text-muted/60 mt-1">Each person has their own private space. You can&apos;t see their goals, habits or reminders here.</p>
      </div>

      {accounts?.length ? (
        <ul className="divide-y divide-[var(--line)]">
          {accounts.map((a) => (
            <li key={a.id} className="py-3">
              <p className="font-medium truncate">{a.name || a.email}</p>
              <p className="text-xs text-muted/60 mt-0.5 break-all">{a.email} · {STATUS[a.status]}</p>
              <div className="flex gap-2 mt-2">
                <button type="button" disabled={busy} onClick={() => suspend(a)} className="btn-ghost btn-sm">{a.status === "suspended" ? "Restore" : "Suspend"}</button>
                <button type="button" disabled={busy} onClick={() => remove(a)} className="btn-ghost btn-sm text-red-400">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        !error && <p className="text-sm text-muted/60">{accounts ? "No other accounts yet" : "Loading…"}</p>
      )}

      {details && (
        <div className="rounded-xl border border-[var(--line)] p-4" role="status">
          <p className="text-sm font-semibold">Account added. Send them this:</p>
          <p className="text-sm whitespace-pre-wrap break-words mt-2">{details}</p>
          <div className="flex gap-2 mt-3">
            <button
              type="button" className="btn btn-sm"
              onClick={() => { navigator.clipboard.writeText(details).then(() => toast("Copied."), () => toast("Couldn't copy. Select the text instead.")); }}
            >Copy details</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setDetails("")}>Done</button>
          </div>
        </div>
      )}

      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void add(e.currentTarget); }}>
        <Field label="Username" name="name" maxLength={40} autoComplete="off" required />
        <Field label="Email" name="email" type="email" autoComplete="off" required />
        <Field label="Temporary password (6 characters or more)" name="temp" minLength={6} autoComplete="off" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm font-semibold text-red-400" role="alert">{error}</p>}
        <button className="btn btn-sm" disabled={busy}>{busy ? "Working…" : "Add account"}</button>
      </form>
    </section>
  );
}
