import { accessCode } from "@/lib/access-server";
import { adminClient, bearer } from "@/lib/accounts-server";

// The signed-in person's own code: GET reads it, POST replaces it.
const handle = (fresh: boolean) => async (request: Request) => {
  try {
    const token = bearer(request);
    const admin = adminClient();
    const { data, error } = token ? await admin.auth.getUser(token) : { data: null, error: true };
    if (error || !data?.user) return Response.json({ code: "session_expired" }, { status: 401 });
    return Response.json({ access: await accessCode(admin, data.user.id, fresh) });
  } catch (err) {
    console.error("[22] access code failed", err);
    return Response.json({ code: "access_failed" }, { status: 500 });
  }
};

export const GET = handle(false);
export const POST = handle(true);
