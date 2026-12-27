import type { User } from "@supabase/supabase-js";
import type { ZodType } from "zod";
import { adminClient, bearer, type Admin } from "./accounts-server";
import { LIMITS, REQUEST_HEADER, REQUEST_VALUE } from "./limits";
import { sessionOver } from "./session-server";
import { SITE_URL } from "./site";

const fail = (code: string, status: number) => Response.json({ code }, { status });

/** Browser calls from this site send a header a cross-site form cannot set. */
export function fromThisSite(request: Request) {
  if (request.headers.get(REQUEST_HEADER) !== REQUEST_VALUE) return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let url: URL;
  try { url = new URL(origin); } catch { return false; }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host && url.host === host) return true;
  if (origin === SITE_URL) return true;
  return false;
}

export async function readJson(request: Request, maxBytes: number = LIMITS.jsonBytes): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > maxBytes) return null;
  const text = await request.text();
  if (Buffer.byteLength(text) > maxBytes) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

export function parseBody<T>(schema: ZodType<T>, raw: unknown): { data: T } | { response: Response } {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { response: fail("validation_failed", 400) };
  return { data: parsed.data };
}

export async function signedIn(request: Request): Promise<{ admin: Admin; user: User; token: string } | { response: Response }> {
  const token = bearer(request);
  if (!token || token.length > 4096) return { response: fail("session_expired", 401) };
  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user || sessionOver(request, data.user, token)) return { response: fail("session_expired", 401) };
  return { admin, user: data.user, token };
}

/** The message is for pages left open since before an update: they show it as it is, as they do not know the code. */
export const blocked = () => Response.json({ code: "bad_request", message: "Mustar Plan was updated. Refresh the page and try again." }, { status: 403 });
export const tooLarge = () => fail("validation_failed", 413);
