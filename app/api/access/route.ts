import { openAccess } from "@/lib/access-server";
import { adminClient } from "@/lib/accounts-server";
import { cleanDesign } from "@/lib/design";
import { blocked, fromThisSite, parseBody, readJson } from "@/lib/guard";
import { HERO_BUCKET, heroPath } from "@/lib/pictures";
import { accessRequestSchema } from "@/lib/schemas";

// Opens someone's look with their access code: colours, fonts, hero image and front-page wording, nothing else.
export async function POST(request: Request) {
  if (!fromThisSite(request)) return blocked();
  const parsed = parseBody(accessRequestSchema, await readJson(request));
  if ("response" in parsed) return parsed.response;
  try {
    const admin = adminClient();
    const found = await openAccess(admin, request, parsed.data.code);
    if ("code" in found) return Response.json({ code: found.code }, { status: found.status });

    const { data, error } = await admin.from("year22").select("design:state->design").eq("user_id", found.user.id).maybeSingle();
    if (error) throw error;
    const design = cleanDesign(data?.design);
    // The image is only sent when this device doesn't have that version yet.
    let image = "";
    if (design.hero && design.hero !== parsed.data.hero) {
      const { data: hero, error: heroError } = await admin.from("year22_heroes").select("image").eq("user_id", found.user.id).maybeSingle();
      if (heroError) throw heroError;
      image = hero?.image ?? "";
      if (!image) { // the old table is empty once a picture has moved to the bucket
        const { data: file, error: fileError } = await admin.storage.from(HERO_BUCKET).download(heroPath(found.user.id));
        if (file) image = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
        else console.warn("[22] hero image failed", fileError); // the code still opens the rest of the look
      }
    }
    return Response.json({ design, image, owner: found.user.app_metadata.role === "owner" });
  } catch (err) {
    console.error("[22] access failed", err);
    return Response.json({ code: "access_failed" }, { status: 500 });
  }
}
