"use client";

import { PALETTES } from "@/lib/design";
import { designFor, paletteOf, PLANS, rememberColor } from "@/lib/plans";
import { Brand, STAR } from "./Brand";
import { ArrowIcon } from "./icons";
import { PeopleCollage } from "./PeopleCollage";
import { SiteFooter } from "./SiteFooter";
import { ThemeToggle, useLook } from "./Theme";

/** Where each colour sits on the logo's arch (used on phones), from left to right. */
const ARCH = PALETTES.map((_, i) => {
  const angle = Math.PI * (1 - i / (PALETTES.length - 1));
  return { "--x": Math.cos(angle).toFixed(4), "--y": (1 - Math.sin(angle)).toFixed(4) } as React.CSSProperties;
});

/** One line of the headline, letter by letter, so each can fly in from its own direction. */
const letters = (text: string) => [...text].map((ch, i) => (
  <span key={i} style={{ "--i": i, "--n": text.length, "--dx": `${((i * 5) % 7 - 3) * 0.5}em`, "--dy": `${i % 2 ? 1.6 : -1.6}em`, "--spin": `${((i * 3) % 5 - 2) * 80}deg` } as React.CSSProperties}>{ch === " " ? "\u00a0" : ch}</span>
));

/** The wording for the chosen colour. Remounted on every change, which replays the animation. */
function Headline({ title, line, sub }: { title: string; line: string; sub: string }) {
  return (
    <>
      <h1 className="land-title mp-title" aria-label={`${title} ${line}`}>
        <span className="mp-line" aria-hidden="true">{letters(title)}</span>
        <span className="mp-line sun" aria-hidden="true">{letters(line)}</span>
      </h1>
      <p className="mp-sub">{sub}</p>
    </>
  );
}

/** The front page for everyone. Picking a colour repaints the page and swaps the people photos. */
export function PublicLanding({ onCreate, onSite, onDashboard, signedIn = false }: { onCreate: () => void; onSite: () => void; onDashboard: () => void; signedIn?: boolean }) {
  const { design, theme, setLook } = useLook();
  const palette = paletteOf(design);
  const picked = PALETTES.findIndex((p) => p.name === palette);
  const pick = (name: string) => { if (!signedIn) rememberColor(name); setLook({ design: designFor(name) }); };

  return (
    <main className="landing">
      <div className="landing-bg" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between gap-3 px-5 sm:px-10 pt-5 sm:pt-8 safe-top">
        <Brand mark="text-xl sm:text-2xl" />
        <div className="flex items-center gap-2">
          <ThemeToggle iconOnly className="land-ghost land-icon" />
          <button type="button" onClick={onDashboard} className="land-ghost land-dash">Dashboard</button>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-10 grid lg:grid-cols-[1fr_1.15fr] items-center content-start lg:content-center gap-8 lg:gap-8 min-h-[calc(100dvh-6rem)] pt-8 sm:pt-10 pb-12">
        <div className="min-w-0">
          <Headline key={palette} {...PLANS[palette]} />

          <fieldset className="mt-6 sm:mt-8">
            <legend className="font-semibold">Pick your colour to start</legend>
            <div className="mp-swatches">
              <svg key={palette} className="mp-shine" viewBox="6 -2 94 94" aria-hidden="true"><path d={STAR} /></svg>
              {PALETTES.map((p, i) => {
                const c = p[theme];
                return (
                  <button key={p.name} type="button" aria-pressed={p.name === palette} aria-label={`${p.name}: ${PLANS[p.name].focus}`} title={PLANS[p.name].focus} onClick={() => pick(p.name)} className="mp-swatch" style={ARCH[i]}>
                    <i key={palette} style={{ background: `linear-gradient(135deg, ${c.accent} 55%, ${c.background} 55%)`, "--i": i, "--far": Math.abs(i - picked) } as React.CSSProperties} />
                  </button>
                );
              })}
            </div>
            <p className="mp-picked" role="status"><b>{palette}</b><span> · </span>{PLANS[palette].focus}</p>
          </fieldset>

          <div className="mp-actions">
            <button type="button" onClick={onCreate} className="land-cta">{signedIn ? "My dashboard" : "Create account"} <ArrowIcon className="w-5 h-5" /></button>
            <button type="button" onClick={onSite} className="land-ghost land-ghost-lg">Your profile</button>
          </div>
        </div>

        <PeopleCollage key={palette} palette={palette} />
      </div>
      <SiteFooter />
    </main>
  );
}
