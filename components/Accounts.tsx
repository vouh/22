"use client";

import { useEffect, useState } from "react";
import { LIMITS } from "@/lib/limits";
import { accountCreateSchema, PASSWORD_RULE, passwordSchema } from "@/lib/schemas";
import { SITE_URL } from "@/lib/site";
import { addAccount, authMessage, deleteAccount, listAccounts, resetAccountPassword, suspendAccount } from "@/lib/supabase";
import type { Account } from "@/lib/types";
import { Field } from "./forms";
import { useYear } from "./YearContext";

const STATUS: Record<Account["status"], string> = { new: "Hasn't finished joining", active: "Active", suspended: "Suspended" };

/** A random starter password with a capital, a number and a special character, without look-alike characters. */
const tempPassword = () => {
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const special = "!@#$%&*";
  const all = lower + upper + digits + special;
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(upper), pick(digits), pick(special), ...Array.from({ length: 7 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

const joined = (day: string) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Owner only: every account, with add, suspend, reset password and delete. The server checks the owner again on every call. */
export function People() {
  const { user, openModal, toast } = useYear();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user.owner) return;
    let alive = true;
    listAccounts().then((a) => { if (alive) setAccounts(a); }, (err) => { if (alive) setError(authMessage(err)); });
    return () => { alive = false; };
  }, [user.owner]);

  if (!user.owner) return null;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError(authMessage(err)); } finally { setBusy(false); }
  }

  const replace = (next: Account) => setAccounts((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null);

  /** The sign-in details to pass on. The password can't be looked up again, only reset. */
  const share = (a: Account, password: string, reset: boolean) => {
    const text = `Hi ${a.name || "there"}, ${reset ? "your Mustar Plan password was reset" : "here is your Mustar Plan account"}.\n\nOpen: ${SITE_URL}\nEmail: ${a.email}\nTemporary password: ${password}\n\nTap “Dashboard” and sign in with these. We'll email you a sign-in code, then you choose your own password.${reset ? "" : " After that you get your own 4-number access code."}`;
    openModal({
      title: reset ? "Password reset" : "Account added",
      body: <><p className="text-sm text-muted/70">Send them this. You won&apos;t see the password again after closing.</p><p className="text-sm whitespace-pre-wrap break-words rounded-xl border border-[var(--line)] p-4 select-all">{text}</p></>,
      okLabel: "Copy details",
      submit: () => { navigator.clipboard.writeText(text).then(() => toast("Copied."), () => toast("Couldn't copy. Select the text instead.")); return false; },
    });
  };

  const add = (name = "", email = "") => openModal({
    title: "Add account",
    body: (
      <>
        <Field label="Name" name="name" maxLength={LIMITS.name} autoComplete="off" required defaultValue={name} />
        <Field label="Email" name="email" type="email" maxLength={LIMITS.email} autoComplete="off" required defaultValue={email} />
        <Field label={`Temporary password. ${PASSWORD_RULE}`} name="temp" minLength={LIMITS.passwordMin} maxLength={LIMITS.passwordMax} autoComplete="off" required defaultValue={tempPassword()} />
      </>
    ),
    okLabel: "Add account",
    submit: (fd) => {
      const checked = accountCreateSchema.safeParse({ name: String(fd.get("name")), email: String(fd.get("email")), password: String(fd.get("temp")) });
      if (!passwordSchema.safeParse(String(fd.get("temp"))).success) { toast(PASSWORD_RULE); return false; }
      if (!checked.success) { toast("Check the name, email and password."); return false; }
      const details = checked.data;
      void run(async () => {
        try {
          const made = await addAccount(details);
          setAccounts((list) => [made, ...(list ?? [])]);
          share(made, details.password, false);
        } catch (err) { toast(authMessage(err)); add(details.name, details.email); }
      });
    },
  });

  const reset = (a: Account) => openModal({
    title: "Reset password",
    body: <p>Give {a.name || a.email} a new temporary password? Their old one stops working, and they choose their own when they next sign in.</p>,
    okLabel: "Reset password",
    submit: () => {
      const password = tempPassword();
      void run(async () => { const next = await resetAccountPassword(a.id, password); replace(next); share(next, password, true); });
    },
  });

  const suspend = (a: Account) => run(async () => {
    const next = await suspendAccount(a.id, a.status !== "suspended");
    replace(next);
    toast(next.status === "suspended" ? "Account suspended." : "Account restored.");
  });

  const remove = (a: Account) => openModal({
    title: "Delete account",
    body: <p>Delete {a.name || a.email} ({a.email}) and all of their goals, habits and reminders? This can&apos;t be undone.</p>,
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
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted/60 max-w-md">Everyone with an account. You can&apos;t see their goals, habits or money.</p>
        <button type="button" className="btn" disabled={busy} onClick={() => add()}>Add account</button>
      </div>
      {error && <p className="text-sm font-semibold text-red-400" role="alert">{error}</p>}
      <section className="card" aria-busy={busy}>
        <h3 className="eyebrow">{accounts ? `${accounts.length} ${accounts.length === 1 ? "account" : "accounts"}` : "Accounts"}</h3>
        {accounts?.length ? (
          <ul className="divide-y divide-[var(--line)] mt-2">
            {accounts.map((a) => (
              <li key={a.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{a.name || a.email}</p>
                  <p className="text-sm text-muted/70 break-all">{a.email}</p>
                  <p className="text-xs text-muted/60 mt-0.5"><span className={a.status === "suspended" ? "font-semibold text-red-400" : ""}>{STATUS[a.status]}</span> · {a.own ? "Added by you" : "Signed up"} {joined(a.joined)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => reset(a)} className="btn-ghost btn-sm" aria-label={`Reset password for ${a.email}`}>Reset password</button>
                  <button type="button" disabled={busy} onClick={() => suspend(a)} className="btn-ghost btn-sm" aria-label={`${a.status === "suspended" ? "Restore" : "Suspend"} ${a.email}`}>{a.status === "suspended" ? "Restore" : "Suspend"}</button>
                  <button type="button" disabled={busy} onClick={() => remove(a)} className="btn-ghost btn-sm text-red-400" aria-label={`Delete ${a.email}`}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          !error && <p className="text-sm text-muted/60 mt-3">{accounts ? "No other accounts yet" : "Loading…"}</p>
        )}
      </section>
    </div>
  );
}
