// Each person's own look. Everything here is checked again when it is read,
// because it is shown before sign-in.

export type Design = {
  /** Hex colours; empty means the original sunset colours. */
  accent: string;
  background: string;
  text: string;
  /** Font ids from FONTS; empty means the original fonts. */
  heading: string;
  body: string;
  /** Changes whenever a new hero image is saved; empty means the original image. */
  hero: string;
};

export type Theme = "dark" | "light";

export const NO_DESIGN: Design = { accent: "", background: "", text: "", heading: "", body: "", hero: "" };

/** `css` names the variable set by next/font in app/layout.tsx. */
export const FONTS: { id: string; name: string; css: string }[] = [
  { id: "jakarta", name: "Plus Jakarta Sans", css: "var(--font-jakarta), system-ui, sans-serif" },
  { id: "fraunces", name: "Fraunces", css: "var(--font-fraunces), Georgia, serif" },
  { id: "inter", name: "Inter", css: "var(--font-inter), system-ui, sans-serif" },
  { id: "nunito", name: "Nunito", css: "var(--font-nunito), system-ui, sans-serif" },
  { id: "poppins", name: "Poppins", css: "var(--font-poppins), system-ui, sans-serif" },
  { id: "quicksand", name: "Quicksand", css: "var(--font-quicksand), system-ui, sans-serif" },
  { id: "grotesk", name: "Space Grotesk", css: "var(--font-grotesk), system-ui, sans-serif" },
  { id: "lora", name: "Lora", css: "var(--font-lora), Georgia, serif" },
  { id: "playfair", name: "Playfair Display", css: "var(--font-playfair), Georgia, serif" },
  { id: "dancing", name: "Dancing Script", css: "var(--font-dancing), cursive" },
];

export const PALETTES: { name: string; accent: string; background: string; text: string }[] = [
  { name: "Sunset", accent: "", background: "", text: "" },
  { name: "Ocean", accent: "#38bdf8", background: "#06131f", text: "#e8f4ff" },
  { name: "Rose", accent: "#f472b6", background: "#1a0a13", text: "#ffeff7" },
  { name: "Forest", accent: "#4ade80", background: "#07140c", text: "#ecfbf1" },
  { name: "Lavender", accent: "#a78bfa", background: "#110b1f", text: "#f3eeff" },
  { name: "Ruby", accent: "#f87171", background: "#170808", text: "#fff0ee" },
  { name: "Blush", accent: "#db2777", background: "#fff5f8", text: "#3b1526" },
  { name: "Sky", accent: "#0369a1", background: "#f3f8fc", text: "#13283a" },
  { name: "Mint", accent: "#0f766e", background: "#f2faf7", text: "#12302b" },
];

/** The original colours, used wherever someone hasn't picked their own. */
export const BASE: Record<Theme, { accent: string; background: string; text: string }> = {
  dark: { accent: "#ff9a1f", background: "#0b0603", text: "#fff5e8" },
  light: { accent: "#ff9a1f", background: "#f6f3ed", text: "#292019" },
};

export function cleanDesign(raw: unknown): Design {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");
  const font = (v: unknown) => (FONTS.some((f) => f.id === v) ? (v as string) : "");
  return {
    accent: hex(d.accent), background: hex(d.background), text: hex(d.text), heading: font(d.heading), body: font(d.body),
    hero: typeof d.hero === "string" && /^[a-z0-9]{1,20}$/.test(d.hero) ? d.hero : "",
  };
}

// ---------- colour maths ----------
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, share: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * share).toString(16).padStart(2, "0")).join("");
};
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Own background colours decide dark or light; otherwise the person's switch does. */
export const themeOf = (d: Design, chosen: Theme): Theme => (d.background ? (luminance(d.background) > 0.25 ? "light" : "dark") : chosen);

export function colorsOf(d: Design, chosen: Theme) {
  const base = BASE[themeOf(d, chosen)];
  return { accent: d.accent || base.accent, background: d.background || base.background, text: d.text || base.text };
}

const panelOf = (background: string, text: string) => mix(background, text, 0.06);

/** Whether normal text can be read on the page and on cards, in every theme this design can show. */
export const readable = (d: Design) =>
  (d.background ? [themeOf(d, "dark")] : (["dark", "light"] as const)).every((t) => {
    const { background, text } = colorsOf(d, t);
    return contrast(text, panelOf(background, text)) >= 4.5 && contrast(text, background) >= 4.5;
  });

/** CSS variables for a design. Empty when it uses the original look. */
export function designVars(d: Design, chosen: Theme): Record<string, string> {
  const vars: Record<string, string> = {};
  const font = (id: string) => FONTS.find((f) => f.id === id)?.css;
  const heading = font(d.heading);
  const body = font(d.body);
  if (heading) { vars["--font-serif"] = heading; vars["--land-font"] = heading; }
  if (body) vars["--font-sans"] = body;
  if (!d.accent && !d.background && !d.text) return vars;

  const { accent, background, text } = colorsOf(d, chosen);
  const panel = panelOf(background, text);
  // Accent-coloured words are nudged towards the text colour until they can be read.
  let flame = accent;
  for (let i = 1; i <= 10 && contrast(flame, panel) < 4.5; i++) flame = mix(accent, text, i / 10);
  const gold = mix(flame, text, 0.3);
  const darkInk = "#140a04";
  const lightButton = contrast(darkInk, accent) >= contrast("#ffffff", accent);
  const start = lightButton ? mix(accent, "#ffffff", 0.35) : accent;
  const end = lightButton ? accent : mix(accent, "#000000", 0.18);
  const line = `color-mix(in srgb, ${text} 15%, transparent)`;
  return {
    ...vars,
    "--night": background, "--panel": panel, "--cream": text, "--gold": gold, "--flame": flame, "--ember": mix(accent, "#000000", 0.2),
    "--line": line, "--glow": accent, "--on-accent": lightButton ? darkInk : "#ffffff",
    "--sunset": `linear-gradient(135deg, ${start}, ${end})`,
    "--sun-1": mix(flame, text, 0.3), "--sun-2": flame, "--sun-3": mix(flame, text, 0.12), "--land-text": text,
    "--color-night": background, "--color-panel": panel, "--color-cream": text, "--color-muted": mix(text, background, 0.2),
    "--color-gold": gold, "--color-flame": flame, "--color-sun": accent,
  };
}
