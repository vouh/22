import { accessCode } from "@/lib/access-server";
import { blocked, fromThisSite, signedIn } from "@/lib/guard";

// The signed-in person's own code: GET reads it, POST replaces it.
const handle = (fresh: boolean) => async (request: Request) => {
  if (fresh && !fromThisSite(request)) return blocked();
  try {
    const auth = await signedIn(request);
    if ("response" in auth) return auth.response;
    return Response.json({ access: await accessCode(auth.admin, auth.user.id, fresh) });
  } catch (err) {
    console.error("[22] access code failed", err);
    return Response.json({ code: "access_failed" }, { status: 500 });
  }
};

export const GET = handle(false);
export const POST = handle(true);
