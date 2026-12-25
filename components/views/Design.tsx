"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cleanDesign, colorsOf, FONTS, mottoOf, paletteFor, PALETTES, readable, SUB_MAX, TITLE_MAX, type Design as DesignType } from "@/lib/design";
import { uid } from "@/lib/model";
import { authMessage, removeHero, saveHero } from "@/lib/supabase";
import original from "@/public/img/hero.webp";
import { paletteOf } from "@/lib/plans";
import { PeopleCollage } from "../PeopleCollage";
import { ThemeToggle, useLook } from "../Theme";
import { useYear } from "../YearContext";

const COLOR_FIELDS = [["accent", "Accent"], ["background", "Background"], ["text", "Text"]] as const;
const FONT_FIELDS = [["heading", "Headings", "Fraunces"], ["body", "Text", "Plus Jakarta Sans"]] as const;

/** Shrinks a photo to a small WebP, or a JPEG where the browser can't make WebP (Safari). Redrawing it also drops hidden data such as where it was taken. */
async function shrink(file: File) {
  const photo = await createImageBitmap(file);
  let size = Math.min(1, 1200 / Math.max(photo.width, photo.height));
  for (let i = 0; i < 6; i++, size *= 0.8) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(photo.width * size));
    canvas.height = Math.max(1, Math.round(photo.height * size));
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fff"; // the JPEG fallback has no transparency
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.8);
    const src = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.8);
    if (src.length < 600_000) return src;
  }
  throw new Error("too large");
}

export function Design() {
  const { S, user, update, toast } = useYear();
  const { theme, heroSrc, preview, setLook } = useLook();
  const [d, setD] = useState<DesignType>(S.design);
  const [photo, setPhoto] = useState(""); // a new image that isn't saved yet
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  // The whole app shows the choices while this page is open.
  useEffect(() => { preview(d); }, [d, preview]);
  useEffect(() => () => preview(null), [preview]);

  const set = (next: Partial<DesignType>) => setD((x) => ({ ...x, ...next }));
  const colors = colorsOf(d, theme);
  const motto = mottoOf(d, user.owner);
  const defaults = mottoOf({ ...d, title: "", line: "", sub: "" }, user.owner);
  const ok = readable(d);
  const changed = !!photo || JSON.stringify(d) !== JSON.stringify(S.design);
  const shownHero = photo || (d.hero && heroSrc);

  async function pick(f?: File) {
    if (!f) return;
    try { setPhoto(await shrink(f)); } catch { toast("That image couldn't be used. Try a JPG or PNG."); }
  }

  async function save() {
    setBusy(true);
    try {
      const next = cleanDesign(d);
      if (photo) {
        await saveHero(user, photo);
        next.hero = uid();
        setLook({ hero: { v: next.hero, src: photo } });
      } else if (!d.hero && S.design.hero) await removeHero(user);
      update((s) => { s.design = next; });
      setLook({ design: next });
      setD(next);
      setPhoto("");
      toast("Design saved.");
    } catch (err) { toast(authMessage(err)); }
    setBusy(false);
  }

  return (
    <div className="max-w-5xl space-y-4">
      <p className="text-sm text-muted/60">Your own colours, fonts, front-page wording and hero image. This only changes your account.</p>

      <section className="card space-y-4">
        <div>
          <h3 className="eyebrow">Front-page wording</h3>
          <p className="text-sm text-muted/60 mt-1">Anyone who enters your access code sees these lines. Leave a line empty to keep the original. Title lines stop at {TITLE_MAX} characters so they stay on one line. The subtext stops at {SUB_MAX}.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="field"><span>First line <span className="text-muted/50">{d.title.length}/{TITLE_MAX}</span></span>
            <input className="input" value={d.title} maxLength={TITLE_MAX} placeholder={defaults.title} onChange={(e) => set({ title: e.target.value.slice(0, TITLE_MAX) })} />
          </label>
          <label className="field"><span>Second line <span className="text-muted/50">{d.line.length}/{TITLE_MAX}</span></span>
            <input className="input" value={d.line} maxLength={TITLE_MAX} placeholder={defaults.line} onChange={(e) => set({ line: e.target.value.slice(0, TITLE_MAX) })} />
          </label>
        </div>
        <label className="field"><span>Subtext <span className="text-muted/50">{d.sub.length}/{SUB_MAX}</span></span>
          <textarea className="input min-h-24" value={d.sub} maxLength={SUB_MAX} placeholder={defaults.sub} onChange={(e) => set({ sub: e.target.value.slice(0, SUB_MAX) })} />
        </label>
        {(d.title || d.line || d.sub) && <button type="button" className="btn-ghost btn-sm" onClick={() => set({ title: "", line: "", sub: "" })}>Use the original wording</button>}
      </section>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <section className="card space-y-4">
          <div className="flex items-center justify-between gap-3"><h3 className="eyebrow">Colours</h3><ThemeToggle className="btn-ghost btn-sm" /></div>
          <div className="grid grid-cols-3 gap-2">
            {PALETTES.map((p) => {
              const c = p[theme];
              const on = paletteFor(d)?.name === p.name;
              return (
                <button
                  key={p.name} type="button" aria-pressed={on} onClick={() => set({ accent: p.accent, background: p.background, text: p.text })}
                  className="palette" style={{ background: c.background, color: c.text, outline: on ? "2px solid var(--flame)" : undefined }}
                ><i style={{ background: c.accent }} />{p.name}</button>
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {COLOR_FIELDS.map(([key, label]) => (
              <label key={key} className="field"><span>{label}</span>
                <input type="color" className="input" value={colors[key]} onChange={(e) => set({ ...(d.background ? colors : {}), [key]: e.target.value })} />
              </label>
            ))}
          </div>
          {!ok && <p className="text-sm font-semibold text-red-400" role="alert">This text is too hard to read on this background. Pick colours that are further apart.</p>}
        </section>

        <section className="card space-y-4">
          <h3 className="eyebrow">Fonts</h3>
          {FONT_FIELDS.map(([key, label, normal]) => (
            <label key={key} className="field"><span>{label}</span>
              <select className="input" value={d[key]} onChange={(e) => set({ [key]: e.target.value })}>
                <option value="">Original ({normal})</option>
                {FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
          ))}
          <div className="rounded-xl border border-[var(--line)] p-4">
            <p className="font-serif text-2xl">{motto.title} {motto.line}</p>
            <p className="text-sm text-muted/70 mt-1">{motto.sub}</p>
            <span className="btn btn-sm inline-block mt-3">Button</span>
          </div>
        </section>

        <section className="card space-y-4">
          <div>
            <h3 className="eyebrow">Hero image</h3>
            <p className="text-sm text-muted/60 mt-1">Anyone who enters your access code can see this image, so don&apos;t use a very private one.</p>
          </div>
          {shownHero
            ? <Image src={shownHero} alt="Your hero image" width={600} height={600} unoptimized className="rounded-xl w-full max-h-72 object-cover" />
            : !user.owner ? <PeopleCollage key={paletteOf(d)} palette={paletteOf(d)} compact />
            : <Image src={original} alt="The original hero image" sizes="(min-width:1024px) 30rem, 92vw" className="rounded-xl w-full max-h-72 object-cover" />}
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm" onClick={() => file.current?.click()}>Choose image</button>
            {(photo || d.hero) && <button type="button" className="btn-ghost btn-sm" onClick={() => { setPhoto(""); set({ hero: "" }); }}>Use the original</button>}
          </div>
        </section>
      </div>

      <div className="design-save">
        <button type="button" className="btn" disabled={busy || !changed || !ok} onClick={save}>{busy ? "Saving…" : "Save design"}</button>
        <button type="button" className="btn-ghost" disabled={busy || !changed} onClick={() => { setD(S.design); setPhoto(""); }}>Undo changes</button>
      </div>
    </div>
  );
}
