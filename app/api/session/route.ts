import { blocked, fromThisSite, signedIn } from "@/lib/guard";
import { activeCookie } from "@/lib/session-server";

/** Someone is using the app, so their sign-in lasts another 12 hours. One that already ended can't be brought back here. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  return Response.json({ ok: true }, { headers: { "Set-Cookie": activeCookie(auth.user, auth.token), "Cache-Control": "no-store" } });
}
