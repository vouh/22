export const notifPermission = (): NotificationPermission | "unsupported" =>
  typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";

export async function notify(
  title: string,
  body: string,
  tag: string,
  data: Record<string, string> = {},
  actions: { action: string; title: string }[] = []
) {
  if (notifPermission() !== "granted") return;
  const opts = { body, tag, data, icon: "/brand/icon-192.png", badge: "/brand/icon-badge.png", renotify: true, vibrate: [200, 100, 200], actions };
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) reg.showNotification(title, opts);
  else new Notification(title, { body, tag, icon: opts.icon });
}

const SOUND = "22.sound";
export const soundOn = () => { try { return localStorage.getItem(SOUND) !== "off"; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND, on ? "on" : "off"); } catch {} };

let audio: AudioContext | undefined;
/** Browsers only allow sound after a tap, so this runs on the first one. */
export function readySound() {
  try { audio ??= new AudioContext(); void audio.resume(); } catch {}
}

/** Three rising notes, and a buzz on phones that can. */
export function chime() {
  if (!soundOn()) return;
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([200, 100, 200]);
  if (audio?.state !== "running") return;
  [659, 784, 1047].forEach((pitch, i) => {
    const at = audio!.currentTime + i * 0.17;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.6);
  });
}
