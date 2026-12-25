import type { Admin } from "@/lib/accounts-server";
import { blocked, fromThisSite, parseBody, readJson, signedIn } from "@/lib/guard";
import { LIMITS } from "@/lib/limits";
import { HERO_BUCKET, heroPath } from "@/lib/pictures";
import { heroSchema } from "@/lib/schemas";

const MAX_BYTES = 2_097_152;

function decode(image: string) {
  const comma = image.indexOf(",");
  const mime = image.slice(5, image.indexOf(";"));
  const bytes = Buffer.from(image.slice(comma + 1), "base64");
  if (!bytes.length || bytes.length > MAX_BYTES) return null;
  const webp = bytes.length > 12 && bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/webp" && !webp) return null;
  if (mime === "image/jpeg" && !jpeg) return null;
  return { bytes, mime };
}

const save = (admin: Admin, userId: string, file: { bytes: Buffer; mime: string }) =>
  admin.storage.from(HERO_BUCKET).upload(heroPath(userId), file.bytes, { upsert: true, contentType: file.mime, cacheControl: "0" });

/** The signed-in person's own picture, or "" when there is none. */
export async function GET(request: Request) {
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const { admin, user } = auth;
  const answer = (image: string) => Response.json({ image }, { headers: { "Cache-Control": "no-store" } });
  try {
    // Where pictures were kept before the bucket; they move over the first time they are opened.
    const { data: old, error: oldError } = await admin.from("year22_heroes").select("image").eq("user_id", user.id).maybeSingle();
    if (oldError) throw oldError;
    if (old?.image) {
      const file = decode(old.image);
      if (file) {
        const { error } = await save(admin, user.id, file);
        if (error) console.warn("[22] moving the picture failed", error);
        else await admin.from("year22_heroes").delete().eq("user_id", user.id);
      }
      return answer(old.image);
    }
    const { data: found, error: listError } = await admin.storage.from(HERO_BUCKET).list(user.id);
    if (listError) throw listError;
    if (!found.length) return answer("");
    const { data, error } = await admin.storage.from(HERO_BUCKET).download(heroPath(user.id));
    if (error) throw error;
    return answer(`data:${data.type};base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}`);
  } catch (err) {
    console.error("[22] hero load failed", err);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
}

/** Saves or removes the signed-in person's own picture. The file type and size are checked here. */
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const parsed = parseBody(heroSchema, await readJson(request, LIMITS.heroChars + 200));
  if ("response" in parsed) return parsed.response;
  const file = decode(parsed.data.image);
  if (!file) return Response.json({ code: "validation_failed" }, { status: 400 });

  const { error } = await save(auth.admin, auth.user.id, file);
  if (error) {
    console.error("[22] hero save failed", error);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
  await auth.admin.from("year22_heroes").delete().eq("user_id", auth.user.id);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const auth = await signedIn(request);
  if ("response" in auth) return auth.response;
  const { error } = await auth.admin.storage.from(HERO_BUCKET).remove([heroPath(auth.user.id)]);
  if (error) {
    console.error("[22] hero delete failed", error);
    return Response.json({ code: "accounts_failed" }, { status: 500 });
  }
  await auth.admin.from("year22_heroes").delete().eq("user_id", auth.user.id);
  return Response.json({ ok: true });
}
