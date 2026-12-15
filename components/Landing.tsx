import Image from "next/image";
import logo from "@/public/brand/logo.png";
import hero from "@/public/img/hero.jpg";
import { ArrowIcon } from "./icons";

export type AuthMode = "signin" | "signup" | "recovery";

export function Landing({ onAuth }: { onAuth: (mode: AuthMode) => void }) {
  return (
    <section className="landing">
      <div className="landing-bg" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5 sm:pt-8 safe-top">
        <span className="flex items-center gap-3">
          <Image src={logo} alt="" className="brand-logo w-14 sm:w-16 h-auto" priority />
          <span className="text-2xl font-extrabold tracking-tight text-white">Year <span className="text-sun">22</span></span>
        </span>
        <button type="button" onClick={() => onAuth("signin")} className="land-ghost">Sign in</button>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-10 grid lg:grid-cols-[1.25fr_1fr] items-center content-center gap-8 lg:gap-12 min-h-[calc(100dvh-6rem)] pt-6 pb-10">
        <figure className="landing-photo order-1 lg:order-2">
          <Image
            src={hero}
            alt="Portrait framed by a giant sunset 22 — Play the man, not the odds."
            sizes="(min-width:1024px) 45vw, 92vw"
            priority
            placeholder="blur"
          />
        </figure>

        <div className="order-2 lg:order-1 min-w-0 text-center lg:text-left">
          <p className="land-eyebrow">The year of the first million</p>
          <h1 className="land-title">
            Play the man.<br />
            <span className="land-title-sun">Not the odds.</span>
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-white/70 max-w-xl mx-auto lg:mx-0 leading-relaxed">
            Goals, daily habits, and a live tracker to your first million. One year. No excuses.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
            <button type="button" onClick={() => onAuth("signin")} className="land-cta">
              Sign in <ArrowIcon className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => onAuth("signup")} className="land-ghost land-ghost-lg">Create an account</button>
          </div>
        </div>
      </div>
    </section>
  );
}
