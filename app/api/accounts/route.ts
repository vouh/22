import { HERO_BUCKET, heroPath } from "@/lib/pictures";
import type { User } from "@supabase/supabase-js";
import { adminClient, createInvited, getOwner, isSuspended, type Admin } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { accountCreateSchema, accountDeleteSchema, accountPatchSchema } from "@/lib/schemas";
import type { Account } from "@/lib/types";

// Everyone's accounts, for the owner. Only sign-in details are handled here: this route
// never reads anyone's goals, habits, money or reminders.

const FOREVER = "876000h"; // 100 years

const fail = (code: string, status: number) => Response.json({ code }, { status });

const toAccount = (u: User): Account => ({
  own: !!u.app_metadata.added_by,
  joined: u.created_at,
  id: u.id,
  email: u.email ?? "",
  name: typeof u.user_metadata.name === "string" ? u.user_metadata.name.slice(0, 40) : "",
  status: isSuspended(u) ? "suspended" : u.app_metadata.must_change_password || !u.email_confirmed_at ? "new" : "active",
});

/** Runs the handler for the owner only. */
const ownerOnly = (write: boolean, handler: (admin: Admin, owner: User, body: unknown) => Promise<Response>) => async (request: Request) => {
  if (write && !fromThisSite(request)) return blocked();
  try {
    const admin = adminClient();
    const owner = await getOwner(request, admin);
    if (!owner) return fail("not_owner", 403);
    const body = request.method === "GET" ? {} : await readJson(request);
    return await handler(admin, owner, body);
  } catch (err) {
    console.error("[22] accounts failed", err);
    return fail("accounts_failed", 500);
  }
};

/** Someone else's account; never the owner's own. */
async function findOther(admin: Admin, owner: User, id: string) {
  if (id === owner.id) return null;
  const { data, error } = await admin.auth.admin.getUserById(id);
  return !error && data.user.app_metadata.role !== "owner" ? data.user : null;
}

export const GET = ownerOnly(false, async (admin, owner) => {
  const all: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    all.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const others = all.filter((u) => u.id !== owner.id && u.app_metadata.role !== "owner");
  return Response.json(others.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(toAccount));
});

export const POST = ownerOnly(true, async (admin, owner, body) => {
  const parsed = parseBody(accountCreateSchema, body);
  if ("response" in parsed) return parsed.response;
  const { name, email, password } = parsed.data;

  const made = await createInvited(admin, {
    email, password, email_confirm: true,
    user_metadata: { name },
    app_metadata: { must_change_password: true, added_by: owner.id },
  });
  if ("code" in made) return fail(made.code, made.status);
  return Response.json(toAccount(made.user), { status: 201 }); // their access code is made at their first sign-in
});

export const PATCH = ownerOnly(true, async (admin, owner, body) => {
  const parsed = parseBody(accountPatchSchema, body);
  if ("response" in parsed) return parsed.response;
  const user = await findOther(admin, owner, parsed.data.id);
  if (!user) return fail("account_not_found", 404);
  const { data, error } = await admin.auth.admin.updateUserById(user.id, "password" in parsed.data
    ? { password: parsed.data.password, app_metadata: { must_change_password: true } } // a temporary one, replaced at their next sign-in
    : { ban_duration: parsed.data.suspended ? FOREVER : "none" });
  if (error) throw error;
  return Response.json(toAccount(data.user));
});

/** Deletes the picture, then the sign-in; the database removes the rest of that user's data with it. */
export const DELETE = ownerOnly(true, async (admin, owner, body) => {
  const parsed = parseBody(accountDeleteSchema, body);
  if ("response" in parsed) return parsed.response;
  const user = await findOther(admin, owner, parsed.data.id);
  if (!user) return fail("account_not_found", 404);
  const { error: pictureError } = await admin.storage.from(HERO_BUCKET).remove([heroPath(user.id)]);
  if (pictureError) throw pictureError;
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw error;
  return Response.json({ ok: true });
});
