import { blocked, fromThisSite, readJson, signedIn } from "@/lib/guard";
import { LIMITS } from "@/lib/limits";
import { checkedState } from "@/lib/schemas";

/** The signed-in person's own plan, or null when they have none yet. A failure is never answered as "none", or a new plan would replace theirs. */
export async function GET(request: Request) {
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const { data, error } = await auth.admin.from("year22").select("state").eq("user_id", auth.user.id).maybeSingle();
  if (error) {
    console.error("[22] state load failed", error);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
  return Response.json({ state: data?.state ?? null }, { headers: { "Cache-Control": "no-store" } });
}

/** Saves the signed-in person's plan after the server has checked every field and length. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const raw = await readJson(request, LIMITS.stateBytes);
  if (!raw || typeof raw !== "object" || !("state" in raw)) return Response.json({ code: "validation_failed" }, { status: 400 });
  const state = checkedState((raw as { state: unknown }).state);
  if (!state) return Response.json({ code: "validation_failed" }, { status: 400 });

  // A page still holding the plan from before a reset must not bring it back.
  const { data: saved, error: savedError } = await auth.admin.from("year22").select("birthday:state->profile->>birthday").eq("user_id", auth.user.id).maybeSingle();
  if (savedError) {
    console.error("[22] state check failed", savedError);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
  if (saved?.birthday && saved.birthday !== state.profile.birthday) return Response.json({ code: "plan_reset" }, { status: 409 });

  const { error } = await auth.admin.from("year22").upsert({
    user_id: auth.user.id,
    email: auth.user.email ?? "",
    state,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[22] state save failed", error);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
