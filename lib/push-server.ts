// Server-only: sends notifications to people's devices through their browser's push service.
import * as webpush from "web-push";
import type { Admin } from "./accounts-server";
import { SITE_URL } from "./site";

export type Device = { endpoint: string; user_id: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; tag: string; habit?: string; view?: string };

/** A person's newest devices are kept; older ones are dropped. */
const MAX_DEVICES = 10;

type Keys = { publicKey: string; privateKey: string };
let known: Keys | undefined;

/** The site's signing keys, made on first use. If two servers race, both end up with the pair saved first. */
export async function pushKeys(db: Admin): Promise<Keys> {
  if (known) return known;
  const read = async () => {
    const { data, error } = await db.from("year22_push_keys").select("public_key,private_key").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ? { publicKey: String(data.public_key), privateKey: String(data.private_key) } : undefined;
  };
  known = await read();
  if (!known) {
    const made = webpush.generateVAPIDKeys();
    const { error } = await db.from("year22_push_keys").upsert({ id: 1, public_key: made.publicKey, private_key: made.privateKey }, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    known = await read();
  }
  if (!known) throw new Error("Push keys could not be saved");
  return known;
}

export async function saveDevice(db: Admin, device: Device) {
  const { error } = await db.from("year22_push").upsert({ ...device, created_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) throw error;
  const { data } = await db.from("year22_push").select("endpoint").eq("user_id", device.user_id).order("created_at", { ascending: false }).range(MAX_DEVICES, MAX_DEVICES + 50);
  for (const old of data ?? []) await db.from("year22_push").delete().eq("endpoint", old.endpoint);
}

/** Sends to every device and forgets those that no longer exist. Returns how many were reached, and any other errors. */
export async function sendPush(db: Admin, devices: Device[], message: PushMessage) {
  const vapidDetails = { subject: SITE_URL, ...(await pushKeys(db)) };
  let reached = 0;
  const errors: string[] = [];
  await Promise.all(devices.map(async (d) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(message), { vapidDetails, TTL: 1800, urgency: "high", timeout: 10_000 });
      reached++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.from("year22_push").delete().eq("endpoint", d.endpoint);
      else errors.push(status ? `push service answered ${status}` : err instanceof Error ? err.message : String(err));
    }
  }));
  return { reached, errors };
}
