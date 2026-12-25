import Image from "next/image";
import hero from "@/public/img/hero.webp";
import { mottoOf } from "@/lib/design";
import { paletteOf } from "@/lib/plans";
import { Brand } from "./Brand";
import { ArrowIcon } from "./icons";
import { PeopleCollage } from "./PeopleCollage";
import { SiteFooter } from "./SiteFooter";
import { ThemeToggle, useLook } from "./Theme";

export type AuthMode = "signup" | "signin" | "forgot" | "reset" | "recovery" | "first";

/** A person's own front page, opened with their access code. The portrait and motto are the owner's. */
export function Landing({ onAuth, onBack, signedIn = false }: { onAuth: (mode: AuthMode) => void; onBack: () => void; signedIn?: boolean }) {
  const { heroSrc, owner, design } = useLook();
  const motto = mottoOf(design, owner);
  return (
    <section className="landing">
      <div className="landing-bg" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5 sm:pt-8 safe-top">
        <Brand mark="text-xl sm:text-2xl" />
        <div className="flex items-center gap-2"><ThemeToggle iconOnly className="land-ghost land-icon" /><button type="button" onClick={() => onAuth("signin")} className="land-ghost land-dash">Dashboard</button></div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-10 grid lg:grid-cols-[1.25fr_1fr] items-center content-center gap-8 lg:gap-12 min-h-[calc(100dvh-6rem)] pt-6 pb-10">
        {!heroSrc && !owner ? <div className="order-3 lg:order-2 min-w-0"><PeopleCollage key={paletteOf(design)} palette={paletteOf(design)} /></div> : <figure className="landing-photo order-1 lg:order-2">
          {heroSrc ? <Image src={heroSrc} alt="Your hero image" width={900} height={1100} unoptimized priority /> : <Image
            src={hero}
            alt="Portrait framed by a giant sunset 22 — Play the man, not the odds."
            sizes="(min-width:1024px) 45vw, 92vw"
            priority
            placeholder="blur"
          />}
        </figure>}

        <div className="order-2 lg:order-1 min-w-0 text-center lg:text-left">
          <h1 className="land-title">
            {motto.title}<br />
            <span className="land-title-sun">{motto.line}</span>
          </h1>
          <p className="mt-6 text-lg sm:text-xl opacity-70 max-w-xl mx-auto lg:mx-0 leading-relaxed">
            {motto.sub}
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
            <button type="button" onClick={() => onAuth("signin")} className="land-cta">
              Go to my dashboard <ArrowIcon className="w-5 h-5" />
            </button>
          </div>
          <button type="button" onClick={onBack} className="quiet-link mt-5">{signedIn ? "See the public site" : "Not you? Back to Mustar Plan"}</button>
        </div>
      </div>
      <SiteFooter newTab />
    </section>
  );
}
