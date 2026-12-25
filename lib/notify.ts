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
  const opts = { body, tag, data, icon: "/brand/mustar-192.png", badge: "/brand/mustar-192.png", renotify: true, actions };
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) reg.showNotification(title, opts);
  else new Notification(title, { body, tag, icon: opts.icon });
}
