"use client";

import { authMessage, resetPassword } from "@/lib/supabase";
import { CloseIcon } from "../icons";
import { useYear } from "../YearContext";

export function Settings() {
  const { S, user, update, toast } = useYear();

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start max-w-5xl">
      <section className="card space-y-4">
        <h3 className="eyebrow">Goal categories</h3>
        {S.categories.length ? (
          <ul className="flex flex-wrap gap-2">
            {S.categories.map((c) => (
              <li key={c} className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] pl-3.5 pr-1 py-1 text-sm">
                {c}
                <button
                  onClick={() => update((d) => { d.categories = d.categories.filter((x) => x !== c); })}
                  className="p-1 rounded-full text-muted/50 hover:text-red-400" aria-label={`Remove ${c}`}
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
            const name = input.value.trim();
            if (!name) return;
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
                  className="p-1 rounded-full text-muted/50 hover:text-red-400" aria-label={`Remove ${em}`}
                ><CloseIcon className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted/60">No addresses — your schedule won&apos;t be emailed</p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
            const em = input.value.trim().toLowerCase();
            if (!input.checkValidity() || !em) { toast("Enter a valid email address."); return; }
            if (S.notifyEmails.includes(em)) { toast(`${em} is already on the list.`); return; }
            if (S.notifyEmails.length >= 20) { toast("You can add up to 20 addresses."); return; }
            update((d) => { d.notifyEmails.push(em); });
            input.value = "";
            input.focus();
          }}
        >
          <input name="email" type="email" className="input text-sm" placeholder="name@example.com" aria-label="Schedule email address" required />
          <button className="btn btn-sm">Add</button>
        </form>
      </section>

      <section className="card space-y-4">
        <h3 className="eyebrow">Password</h3>
        <p className="font-medium truncate">{user.email}</p>
        <button
          onClick={async () => {
            try { await resetPassword(user.email); toast(`Reset link sent to ${user.email}`); }
            catch (err) { toast(authMessage(err)); }
          }}
          className="btn btn-sm"
        >Email me a reset link</button>
      </section>
    </div>
  );
}
