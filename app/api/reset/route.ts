import { accessCode } from "@/lib/access-server";
import type { Admin } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson, signedIn } from "@/lib/guard";
import { normalize } from "@/lib/model";
import { localClock } from "@/lib/reminders-server";
import { resetRoom, resetState } from "@/lib/reset";
import { checkedState, resetSchema } from "@/lib/schemas";

const fail = (code: string, status: number) => Response.json({ code }, { status });

/** Their saved plan, today's date where they are, and how many resets are left. */
async function load(admin: Admin, userId: string) {
  const [plan, past] = await Promise.all([
    admin.from("year22").select("state").eq("user_id", userId).maybeSingle(),
    admin.from("year22_resets").select("day").eq("user_id", userId),
  ]);
  if (plan.error) throw plan.error;
  if (past.error) throw past.error;
  const state = normalize(plan.data?.state ?? {});
  const { day } = localClock(state.profile.timezone, new Date());
  return { found: !!plan.data, state, day, room: resetRoom((past.data as { day: string }[]).map((r) => r.day), day) };
}

export async function GET(request: Request) {
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  try {
    return Response.json((await load(auth.admin, auth.user.id)).room, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[22] reset check failed", err);
    return fail("reset_failed", 500);
  }
}

/** Resets the signed-in person's plan once they have typed their access code. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const parsed = parseBody(resetSchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  const { kind, code } = parsed.data;
  try {
    if (code !== await accessCode(auth.admin, auth.user.id)) return fail("reset_code", 403);
    const { found, state, day, room } = await load(auth.admin, auth.user.id);
    if (room.next) return fail("reset_limit", 409);
    const next = found && checkedState(resetState(state, kind, day));
    if (!next) return fail("reset_failed", 409);
    const { data, error } = await auth.admin.rpc("year22_reset", { p_user: auth.user.id, p_kind: kind, p_day: day, p_state: next });
    if (error) throw error;
    if (data !== "ok") return fail(data === "limit" ? "reset_limit" : "reset_failed", 409);
    return Response.json({ state: next }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[22] reset failed", err);
    return fail("reset_failed", 500);
  }
}
