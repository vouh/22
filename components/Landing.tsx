import Image from "next/image";
import logo from "@/public/brand/logo.png";
import hero from "@/public/img/hero.jpg";
import { ArrowIcon } from "./icons";
import { ThemeToggle } from "./Theme";

export type AuthMode = "signin" | "forgot" | "recovery";

export function Landing({ onAuth }: { onAuth: (mode: AuthMode) => void }) {
  return (
    <section className="landing">
      <div className="landing-bg" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5 sm:pt-8 safe-top">
        <Image src={logo} alt="Year 22" className="brand-logo w-20 sm:w-24 h-auto" priority />
        <div className="flex items-center gap-2"><ThemeToggle className="land-ghost" /><button type="button" onClick={() => onAuth("signin")} className="land-ghost">Sign in</button></div>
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
          </div>
          <p className="mt-4 text-sm text-white/55">New admin accounts are added from the admin dashboard.</p>
        </div>
      </div>
    </section>
  );
}
