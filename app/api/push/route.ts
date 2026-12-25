import { blocked, fromThisSite, parseBody, readJson, signedIn } from "@/lib/guard";
import { pushKeys, saveDevice, sendPush, type Device } from "@/lib/push-server";
import { pushDeviceSchema, pushEndpointSchema } from "@/lib/schemas";

const failed = (err: unknown) => {
  console.error("[22] push failed", err);
  return Response.json({ code: "push_failed" }, { status: 500 });
};

/** The public key a browser needs to turn notifications on. */
export async function GET(request: Request) {
  try {
    const auth = await signedIn(request);
    if ("response" in auth) return auth.response;
    return Response.json({ key: (await pushKeys(auth.admin)).publicKey }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) { return failed(err); }
}

/** Remembers this device for the signed-in person, and sends it a first notification when asked. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  try {
    const auth = await signedIn(request);
    if ("response" in auth) return auth.response;
    const parsed = parseBody(pushDeviceSchema, await readJson(request));
    if ("response" in parsed) return parsed.response;
    const { endpoint, keys, test } = parsed.data;
    const device: Device = { endpoint, user_id: auth.user.id, p256dh: keys.p256dh, auth: keys.auth };
    await saveDevice(auth.admin, device);
    if (test) {
      const { reached, errors } = await sendPush(auth.admin, [device], { title: "Notifications are on", body: "Your reminders will show up here, even when Mustar Plan is closed.", tag: "test" });
      if (!reached) return failed(errors[0] ?? "device is gone");
    }
    return Response.json({ ok: true });
  } catch (err) { return failed(err); }
}

export async function DELETE(request: Request) {
  if (!fromThisSite(request)) return blocked();
  try {
    const auth = await signedIn(request);
    if ("response" in auth) return auth.response;
    const parsed = parseBody(pushEndpointSchema, await readJson(request));
    if ("response" in parsed) return parsed.response;
    const { error } = await auth.admin.from("year22_push").delete().eq("endpoint", parsed.data.endpoint).eq("user_id", auth.user.id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (err) { return failed(err); }
}
