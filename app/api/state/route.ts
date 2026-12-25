import { blocked, fromThisSite, readJson, signedIn } from "@/lib/guard";
import { LIMITS } from "@/lib/limits";
import { checkedState } from "@/lib/schemas";

/** Saves the signed-in person's plan after the server has checked every field and length. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const raw = await readJson(request, LIMITS.stateBytes);
  if (!raw || typeof raw !== "object" || !("state" in raw)) return Response.json({ code: "validation_failed" }, { status: 400 });
  const state = checkedState((raw as { state: unknown }).state);
  if (!state) return Response.json({ code: "validation_failed" }, { status: 400 });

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
