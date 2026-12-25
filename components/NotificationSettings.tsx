"use client";

import { useState } from "react";
import { chime, setSound, soundOn } from "@/lib/notify";
import { disablePush, pushOn } from "@/lib/push-client";
import { useYear } from "./YearContext";

/** Phone and computer notifications, for this device only. */
export function NotificationSettings() {
  const { askPermission, toast } = useYear();
  const [busy, setBusy] = useState(false);
  const [sound, setSoundOn] = useState(soundOn);
  const on = pushOn();

  const run = async (job: () => Promise<unknown>) => { setBusy(true); try { await job(); } catch { toast("That didn't work. Try again in a moment."); } finally { setBusy(false); } };

  return (
    <section className="card space-y-4">
      <div>
        <h3 className="eyebrow">Notifications on this device</h3>
        <p className="text-sm text-muted/60 mt-1">{on ? "On. Reminders show up here even when the app is closed or you're signed out. Turn them off here if you share this device. Emails are separate and keep coming." : "Off. Turn them on to get reminders here even when the app is closed, as well as by email."}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void run(() => askPermission(true))} className="btn btn-sm">{on ? "Send a test" : "Turn on"}</button>
        {on && <button type="button" disabled={busy} onClick={() => void run(async () => { await disablePush(); toast("Notifications are off on this device."); })} className="btn-ghost btn-sm">Turn off</button>}
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="w-5 h-5 accent-flame" checked={sound} onChange={(e) => { setSound(e.target.checked); setSoundOn(e.target.checked); if (e.target.checked) chime(); }} />
        Play a sound while the app is open
      </label>
    </section>
  );
}
