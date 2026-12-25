// Turns phone and computer notifications on and off for this device.
import { notifPermission } from "./notify";
import { forgetDevice, pushKey, rememberDevice } from "./supabase";

const CHOICE = "22.push";
const choice = () => { try { return localStorage.getItem(CHOICE); } catch { return null; } };
const setChoice = (v: "on" | "off") => { try { localStorage.setItem(CHOICE, v); } catch {} };

const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
/** This device gets its reminders from the server. */
export const pushOn = () => pushSupported() && notifPermission() === "granted" && choice() === "on";
export const pushTurnedOff = () => choice() === "off";

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Needs permission first. `test` sends a notification straight away, to show that it works. */
export async function enablePush(test: boolean) {
  if (!pushSupported()) throw new Error("Push isn't supported here");
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: bytes(await pushKey()) };
  let sub: PushSubscription;
  try { sub = await pushManager.subscribe(options); }
  catch {
    // A leftover from an earlier key blocks a new one.
    await (await pushManager.getSubscription())?.unsubscribe();
    sub = await pushManager.subscribe(options);
  }
  const { endpoint, keys } = sub.toJSON();
  await rememberDevice({ endpoint, keys, test });
  setChoice("on");
}

/** Only from Settings: signing out keeps reminders coming. Remembered, so the next sign-in doesn't turn it on again. */
export async function disablePush() {
  setChoice("off");
  if (!pushSupported()) return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  await forgetDevice(sub.endpoint).catch(() => {}); // once unsubscribed, the server drops it at the next send anyway
  await sub.unsubscribe();
}
