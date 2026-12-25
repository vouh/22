import { NO_DESIGN, paletteFor, PALETTES, type Design } from "./design";

export const SITE_NAME = "Mustar Plan";

/** What each colour on the public page plans for, with an example week. */
export const PLANS: Record<string, { /** Front-page wording: a planning problem or benefit. Keep both lines to 16 characters. */ title: string; line: string; sub: string; focus: string; goal: string; habits: [title: string, days: string][] }> = {
  Sunset: { title: "Stop dreaming.", line: "Start planning.", sub: "Big goals stall without steps. Break yours into small ones and start today.", focus: "Big goals", goal: "Launch my own business", habits: [["Work on the idea", "1111100"], ["Talk to a customer", "0101000"], ["Plan next week", "0000001"]] },
  Ocean: { title: "Head too full?", line: "Put it here.", sub: "Get every plan out of your head and see only what today needs.", focus: "A calmer life", goal: "Feel less rushed", habits: [["Phone off by 21:00", "1111111"], ["Ten quiet minutes", "1010101"], ["Long walk", "0000010"]] },
  Rose: { title: "Too busy for us?", line: "Plan the time.", sub: "The people you love need more than leftover time. Give them a day.", focus: "People I love", goal: "Show up for my people", habits: [["Call home", "0010001"], ["Date night", "0000100"], ["Send a kind message", "1111111"]] },
  Forest: { title: "Keep the habit.", line: "Feel the change.", sub: "Motivation fades. Small daily ticks keep your health on track.", focus: "Good health", goal: "Get stronger this year", habits: [["Drink more water", "1111111"], ["Work out", "1010100"], ["Cook at home", "1101001"]] },
  Lavender: { title: "Make the plan.", line: "Be the star.", sub: "Your goals, daily habits and money in one place, in your own colours.", focus: "Learning", goal: "Speak a new language", habits: [["Learn 10 words", "1111111"], ["Watch without subtitles", "0000110"], ["Practise speaking", "0101000"]] },
  Ruby: { title: "Always starting?", line: "Finish this one.", sub: "Watch your progress grow each day and get past week one.", focus: "Bold moves", goal: "Run a half marathon", habits: [["Easy run", "1010000"], ["Speed run", "0000100"], ["Long run", "0000001"]] },
  Blush: { title: "You come first.", line: "Plan like it.", sub: "Everyone else gets your time. Save some for rest, joy and you.", focus: "Looking after me", goal: "Put myself first", habits: [["Sleep by 22:30", "1111100"], ["Write one page", "1010101"], ["Do something fun", "0000010"]] },
  Sky: { title: "Always rushing?", line: "Take time back.", sub: "Deadlines stop sneaking up when every task has a day and a reminder.", focus: "Study and work", goal: "Pass my exams", habits: [["Study one topic", "1111100"], ["Past paper", "0000010"], ["Tidy my notes", "0000001"]] },
  Mint: { title: "Where did it go?", line: "Know every coin.", sub: "Track what you earn, spend and save, and see your target get closer.", focus: "Money", goal: "Save for my own place", habits: [["Write down spending", "1111111"], ["Move money to savings", "0000100"], ["Cook, don't order", "1111000"]] },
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
