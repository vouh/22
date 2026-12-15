"use client";

import { useRef } from "react";
import { DEFAULT, isBackup, normalize, today } from "@/lib/model";
import { notify, notifPermission } from "@/lib/notify";
import { authMessage, resetPassword } from "@/lib/supabase";
import { confirmModal, Field } from "../forms";
import { useYear } from "../YearContext";

export function Settings() {
  const ctx = useYear();
  const { S, user, update, replaceState, toast, askPermission, signOut } = ctx;
  const p = S.profile;
  const perm = notifPermission();
  const fileRef = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
    a.download = `22-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const d: unknown = JSON.parse(await file.text());
      if (!isBackup(d)) throw new Error("bad");
      replaceState(normalize(d));
      toast("Backup restored.");
    } catch {
      toast("That file isn't a 22 backup.");
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <div>
        <section className="card space-y-3 mb-3">
          <h3 className="font-bold">Account</h3>
          <p className="text-sm text-muted/80">
            Signed in as <b>{user.email}</b>. Your data syncs to the cloud, so you can sign in from any device.
          </p>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                try { await resetPassword(user.email); toast(`Reset link sent to ${user.email}`); }
                catch (err) { toast(authMessage(err)); }
              }}
              className="btn-ghost btn-sm flex-1"
            >Email me a password reset</button>
            <button onClick={signOut} className="btn btn-sm flex-1">Sign out</button>
          </div>
        </section>
        <form
          className="card space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const s = (k: string) => String(fd.get(k) ?? "").trim();
            update((d) => {
              Object.assign(d.profile, {
                name: s("name"), birthday: s("birthday") || d.profile.birthday,
                currency: s("currency") || "$", target: +s("target") || 1000000,
              });
            });
            toast("Saved.");
          }}
        >
          <Field label="Your name" name="name" defaultValue={p.name} placeholder="What should 22 call you?" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Birthday (start of year 22)" name="birthday" type="date" defaultValue={p.birthday} required />
            <Field label="Currency symbol" name="currency" defaultValue={p.currency} maxLength={5} />
          </div>
          <Field label="Money target" name="target" type="number" min={1} step="any" defaultValue={p.target} />
          <button className="btn w-full">Save</button>
        </form>
      </div>
      <div>
        <section className="card space-y-3">
          <h3 className="font-bold">Notifications</h3>
          <p className="text-sm text-muted/80">
            Status: <b>{perm}</b>. Reminders fire while 22 is open or installed and running in the background.
          </p>
          <div className="flex gap-2">
            {perm !== "granted" && perm !== "unsupported" && (
              <button onClick={() => askPermission(true)} className="btn btn-sm flex-1">Turn on</button>
            )}
            <button
              onClick={async () => { if (await askPermission(true)) notify("22 is with you 💚", "This is what your reminders will look like.", "test"); }}
              className="btn-ghost btn-sm flex-1"
            >Send a test</button>
          </div>
        </section>
        <section className="card mt-3 space-y-3">
          <h3 className="font-bold">Your data</h3>
          <p className="text-sm text-muted/80">Saved to your account in the cloud. You can also download a backup file.</p>
          <div className="flex gap-2">
            <button onClick={exportData} className="btn-ghost btn-sm flex-1">Export backup</button>
            <button onClick={() => fileRef.current?.click()} className="btn-ghost btn-sm flex-1">Import backup</button>
            <input
              ref={fileRef} type="file" accept="application/json" className="hidden"
              onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ""; }}
            />
          </div>
          <button
            onClick={() => confirmModal(ctx, "Erase everything?", "All your goals, habits, reminders and money entries will be deleted from your account. Export a backup first if unsure.", () => { replaceState(structuredClone(DEFAULT)); ctx.nav("today"); })}
            className="btn-ghost btn-sm w-full text-red-400"
          >Erase everything</button>
        </section>
      </div>
    </div>
  );
}
