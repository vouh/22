import { NO_DESIGN, paletteFor, PALETTES, type Design } from "./design";

export const SITE_NAME = "Mustar Plan";

/** What each colour on the public page plans for, with an example week. */
export const PLANS: Record<string, { focus: string; goal: string; habits: [title: string, days: string][] }> = {
  Sunset: { focus: "Big goals", goal: "Launch my own business", habits: [["Work on the idea", "1111100"], ["Talk to a customer", "0101000"], ["Plan next week", "0000001"]] },
  Ocean: { focus: "A calmer life", goal: "Feel less rushed", habits: [["Phone off by 21:00", "1111111"], ["Ten quiet minutes", "1010101"], ["Long walk", "0000010"]] },
  Rose: { focus: "People I love", goal: "Show up for my people", habits: [["Call home", "0010001"], ["Date night", "0000100"], ["Send a kind message", "1111111"]] },
  Forest: { focus: "Good health", goal: "Get stronger this year", habits: [["Drink more water", "1111111"], ["Work out", "1010100"], ["Cook at home", "1101001"]] },
  Lavender: { focus: "Learning", goal: "Speak a new language", habits: [["Learn 10 words", "1111111"], ["Watch without subtitles", "0000110"], ["Practise speaking", "0101000"]] },
  Ruby: { focus: "Bold moves", goal: "Run a half marathon", habits: [["Easy run", "1010000"], ["Speed run", "0000100"], ["Long run", "0000001"]] },
  Blush: { focus: "Looking after me", goal: "Put myself first", habits: [["Sleep by 22:30", "1111100"], ["Write one page", "1010101"], ["Do something fun", "0000010"]] },
  Sky: { focus: "Study and work", goal: "Pass my exams", habits: [["Study one topic", "1111100"], ["Past paper", "0000010"], ["Tidy my notes", "0000001"]] },
  Mint: { focus: "Money", goal: "Save for my own place", habits: [["Write down spending", "1111111"], ["Move money to savings", "0000100"], ["Cook, don't order", "1111000"]] },
};

const KEY = "22.color";

/** The colour a visitor picked on the public page, as a design. Remembered on this device only. */
export function pickedDesign(): Design {
  let name = "";
  try { name = localStorage.getItem(KEY) ?? ""; } catch {}
  return designFor(name || "Lavender");
}
export function designFor(name: string): Design {
  const p = PALETTES.find((x) => x.name === name);
  return p ? { ...NO_DESIGN, accent: p.accent, background: p.background, text: p.text } : NO_DESIGN;
}
export const rememberColor = (name: string) => { try { localStorage.setItem(KEY, name); } catch {} };
/** The palette a design uses; own colours fall back to the first one. */
export const paletteOf = (d: Design) => paletteFor(d)?.name ?? "Lavender";
