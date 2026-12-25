import type { User } from "@supabase/supabase-js";
import { adminClient, getOwner, isSuspended, type Admin } from "@/lib/accounts-server";
import type { Account } from "@/lib/types";

// Accounts the owner added. Only sign-in details are handled here: this route
// never reads anyone's goals, habits, money or reminders.

const FOREVER = "876000h"; // 100 years

const fail = (code: string, status: number) => Response.json({ code }, { status });

const toAccount = (u: User): Account => ({
  id: u.id,
  email: u.email ?? "",
  name: typeof u.user_metadata.name === "string" ? u.user_metadata.name : "",
  status: isSuspended(u) ? "suspended" : u.app_metadata.must_change_password ? "new" : "active",
});

/** Runs the handler for the owner only. */
const ownerOnly = (handler: (admin: Admin, owner: User, body: Record<string, unknown>) => Promise<Response>) => async (request: Request) => {
  try {
    const admin = adminClient();
    const owner = await getOwner(request, admin);
    if (!owner) return fail("not_owner", 403);
    const body = request.method === "GET" ? {} : await request.json().catch(() => null);
    return await handler(admin, owner, body && typeof body === "object" ? body : {});
  } catch (err) {
    console.error("[22] accounts failed", err);
    return fail("accounts_failed", 500);
  }
};

/** An account this owner added; never the owner's own or an unrelated one. */
async function findAdded(admin: Admin, owner: User, id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || id === owner.id) return null;
  const { data, error } = await admin.auth.admin.getUserById(id);
  return !error && data.user.app_metadata.added_by === owner.id ? data.user : null;
}

export const GET = ownerOnly(async (admin, owner) => {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return Response.json(data.users.filter((u) => u.app_metadata.added_by === owner.id).map(toAccount));
});

export const POST = ownerOnly(async (admin, owner, body) => {
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return fail("validation_failed", 400);
  if (password.length < 6) return fail("weak_password", 400);

  // The database refuses new users unless their email was just invited (supabase/schema.sql).
  const invites = admin.from("year22_invites");
  const { error: inviteError } = await invites.upsert({ email, created_at: new Date().toISOString() });
  if (inviteError) { console.error("[22] invite failed", inviteError); return fail("accounts_not_ready", 500); }
  try {
    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { name },
      app_metadata: { must_change_password: true, added_by: owner.id },
    });
    if (error) {
      console.error("[22] account not created", error);
      return fail(error.code === "email_exists" ? "account_exists" : error.code ?? "accounts_failed", error.status ?? 500);
    }
    return Response.json(toAccount(data.user), { status: 201 }); // their access code is made at their first sign-in
  } finally {
    await admin.from("year22_invites").delete().eq("email", email);
  }
});

export const PATCH = ownerOnly(async (admin, owner, body) => {
  const user = await findAdded(admin, owner, body.id);
  if (!user) return fail("account_not_found", 404);
  if (typeof body.suspended !== "boolean") return fail("validation_failed", 400);
  const { data, error } = await admin.auth.admin.updateUserById(user.id, { ban_duration: body.suspended ? FOREVER : "none" });
  if (error) throw error;
  return Response.json(toAccount(data.user));
});

/** Deletes the sign-in; the database removes that user's data with it. */
export const DELETE = ownerOnly(async (admin, owner, body) => {
  const user = await findAdded(admin, owner, body.id);
  if (!user) return fail("account_not_found", 404);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw error;
  return Response.json({ ok: true });
});
