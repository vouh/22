"use client";

import { useState } from "react";
import { LIMITS } from "@/lib/limits";
import { fmtDate } from "@/lib/model";
import { emailSchema, nameSchema } from "@/lib/schemas";
import { authMessage, sendResetCode } from "@/lib/supabase";
import { AccessSettings } from "../AccessCode";
import { AppUpdate } from "../AppUpdate";
import { NotificationSettings } from "../NotificationSettings";
import { BreakButton } from "../Break";
import { ResetSettings } from "../ResetPlan";
import { Field } from "../forms";
import { CloseIcon } from "../icons";
import { useYear } from "../YearContext";

export function Settings() {
  const { S, user, update, toast, signOut, openReset, nav } = useYear();
  const [sending, setSending] = useState(false);

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start max-w-5xl">
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const name = nameSchema.safeParse(String(fd.get("name") ?? ""));
          if (!name.success && String(fd.get("name") ?? "").trim()) { toast("Use a name up to 40 characters."); return; }
          update((d) => { d.profile.name = name.success ? name.data : ""; });
          toast("Saved.");
        }}
      >
        <h3 className="eyebrow">You</h3>
        <Field label="Name" name="name" defaultValue={S.profile.name} maxLength={40} autoComplete="given-name" />
        <button className="btn btn-sm">Save</button>
      </form>

      <section className="card space-y-4">
        <div>
          <h3 className="eyebrow">Customize</h3>
          <p className="text-sm text-muted/60 mt-1">Your own colours, fonts, front-page wording and hero image.</p>
        </div>
        <button type="button" onClick={() => nav("design")} className="btn btn-sm">Customize my app</button>
      </section>

      <section className="card space-y-4">
        <h3 className="eyebrow">Goal categories</h3>
        {S.categories.length ? (
          <ul className="flex flex-wrap gap-2">
            {S.categories.map((c) => (
              <li key={c} className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] pl-3.5 pr-1 py-1 text-sm">
                {c}
                <button
                  onClick={() => update((d) => { d.categories = d.categories.filter((x) => x !== c); })}
                  className="tap p-1 rounded-full text-muted/50 hover:text-red-400" aria-label={`Remove ${c}`}
                ><CloseIcon className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted/60">No categories yet</p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("category") as HTMLInputElement;
            const name = input.value.trim().slice(0, LIMITS.category);
            if (!name) return;
            if (S.categories.length >= LIMITS.categories) { toast("You already have the most categories this plan can hold."); return; }
            if (S.categories.some((c) => c.toLowerCase() === name.toLowerCase())) { toast(`“${name}” already exists.`); return; }
            update((d) => { d.categories.push(name); });
            input.value = "";
            input.focus();
          }}
        >
          <input name="category" className="input text-sm" placeholder="New category" maxLength={30} aria-label="New category" required />
          <button className="btn btn-sm">Add</button>
        </form>
      </section>

      <section className="card space-y-4">
        <h3 className="eyebrow">Schedule emails</h3>
        {S.notifyEmails.length ? (
          <ul className="divide-y divide-[var(--line)]">
            {S.notifyEmails.map((em) => (
              <li key={em} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate">{em}</span>
                <button
                  onClick={() => update((d) => { d.notifyEmails = d.notifyEmails.filter((x) => x !== em); })}
                  className="tap p-1 rounded-full text-muted/50 hover:text-red-400" aria-label={`Remove ${em}`}
                ><CloseIcon className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted/60">No addresses — your schedule won&apos;t be emailed</p>
        )}
        {!user.trusted ? !S.notifyEmails.includes(user.email.toLowerCase()) && (
          <button type="button" className="btn btn-sm" onClick={() => update((d) => { d.notifyEmails = [user.email.toLowerCase()]; })}>Email my schedule to me</button>
        ) : <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
            const checked = emailSchema.safeParse(input.value);
            if (!checked.success) { toast("Enter a valid email address."); return; }
            const em = checked.data;
            if (S.notifyEmails.includes(em)) { toast(`${em} is already on the list.`); return; }
            if (S.notifyEmails.length >= 20) { toast("You can add up to 20 addresses."); return; }
            update((d) => { d.notifyEmails.push(em); });
            input.value = "";
            input.focus();
          }}
        >
          <input name="email" type="email" maxLength={LIMITS.email} className="input text-sm" placeholder="name@example.com" aria-label="Schedule email address" required />
          <button className="btn btn-sm">Add</button>
        </form>}
      </section>

      <NotificationSettings />

      <section className="card space-y-4">
        <h3 className="eyebrow">Account</h3>
        <p className="font-medium truncate">{user.email}</p>
        <div className="flex flex-wrap gap-2">
        <button
          disabled={sending}
          onClick={async () => {
            setSending(true);
            try { await sendResetCode(user.email); openReset(); }
            catch (err) { toast(authMessage(err)); }
            finally { setSending(false); }
          }}
          className="btn btn-sm"
        >{sending ? "Sending code…" : "Change password"}</button>
        <button onClick={() => { void signOut(); }} className="btn-ghost btn-sm">Sign out</button>
        </div>
      </section>

      <AccessSettings />
      <AppUpdate />
      <section className="card space-y-4">
        <div>
          <h3 className="eyebrow">Take a break</h3>
          <p className="text-sm text-muted/60 mt-1">{S.profile.pausedAt ? `Your plan has been paused since ${fmtDate(S.profile.pausedAt)}.` : "Pause the whole plan. You carry on from the same day when you're back."}</p>
        </div>
        <BreakButton className="btn btn-sm" />
      </section>
      <ResetSettings />

      {user.owner && (
        <section className="card space-y-4">
          <div>
            <h3 className="eyebrow">People</h3>
            <p className="text-sm text-muted/60 mt-1">See every account, add one, suspend it, reset its password or delete it.</p>
          </div>
          <button type="button" onClick={() => nav("people")} className="btn btn-sm">Manage people</button>
        </section>
      )}
    </div>
  );
}
