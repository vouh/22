"use client";

import { PALETTES } from "@/lib/design";
import { designFor, paletteOf, PLANS, rememberColor } from "@/lib/plans";
import { Brand } from "./Brand";
import { ArrowIcon } from "./icons";
import { PeopleCollage } from "./PeopleCollage";
import { ThemeToggle, useLook } from "./Theme";

/** Where each colour sits on the logo's arch (used on phones), from left to right. */
const ARCH = PALETTES.map((_, i) => {
  const angle = Math.PI * (1 - i / (PALETTES.length - 1));
  return { "--x": Math.cos(angle).toFixed(4), "--y": (1 - Math.sin(angle)).toFixed(4) } as React.CSSProperties;
});

/** The front page for everyone. Picking a colour repaints the page and swaps the people photos. */
export function PublicLanding({ onCreate, onSite, onDashboard }: { onCreate: () => void; onSite: () => void; onDashboard: () => void }) {
  const { design, theme, setLook } = useLook();
  const palette = paletteOf(design);
  const pick = (name: string) => { rememberColor(name); setLook({ design: designFor(name) }); };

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

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-10 grid lg:grid-cols-[1.2fr_1fr] items-center content-center gap-10 lg:gap-14 min-h-[calc(100dvh-6rem)] pt-8 sm:pt-10 pb-12">
        <div className="min-w-0">
          <h1 className="land-title">
            Make the plan.<br />
            <span className="land-title-sun">Be the star.</span>
          </h1>
          <p className="mt-4 sm:mt-6 text-lg sm:text-xl opacity-75 max-w-xl leading-relaxed">Your goals, daily habits and money in one place, in your own colours.</p>

          <fieldset className="mt-6 sm:mt-8">
            <legend className="font-semibold">Pick your colour to start</legend>
            <div className="mp-swatches">
              <svg key={palette} className="mp-shine" viewBox="32 34 36 40" aria-hidden="true"><path d="M50 34Q52.5 51.5 68 54 52.5 56.5 50 74 47.5 56.5 32 54 47.5 51.5 50 34Z" /></svg>
              {PALETTES.map((p, i) => {
                const c = p[theme];
                return (
                  <button key={p.name} type="button" aria-pressed={p.name === palette} aria-label={`${p.name}: ${PLANS[p.name].focus}`} title={PLANS[p.name].focus} onClick={() => pick(p.name)} className="mp-swatch" style={ARCH[i]}>
                    <i style={{ background: `linear-gradient(135deg, ${c.accent} 55%, ${c.background} 55%)` }} />
                  </button>
                );
              })}
            </div>
            <p className="mp-picked" role="status"><b>{palette}</b><span> · </span>{PLANS[palette].focus}</p>
          </fieldset>

          <div className="mp-actions">
            <button type="button" onClick={onCreate} className="land-cta">Create account <ArrowIcon className="w-5 h-5" /></button>
            <button type="button" onClick={onSite} className="land-ghost land-ghost-lg">Go to your site</button>
          </div>
        </div>

        <PeopleCollage key={palette} palette={palette} />
      </div>
    </main>
  );
}
