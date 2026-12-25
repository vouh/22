import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "./Brand";
import { SiteFooter } from "./SiteFooter";
import { ThemeToggle } from "./Theme";

export const LEGAL_UPDATED = "25 December 2026";
export const Contact = () => <a href="https://spectretechltd.com/contact" target="_blank" rel="noopener">Spectre Tech contact page</a>;

/** Shared layout of the Privacy Policy and the Terms of Use, plain, in the visitor's own colour and theme. */
export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: [heading: string, body: ReactNode][] }) {
  return (
    <div className="landing legal-page">
      <header className="relative z-10 flex items-center justify-between gap-3 px-5 sm:px-10 pt-5 sm:pt-8 safe-top">
        <Link href="/" className="legal-home"><Brand mark="text-xl sm:text-2xl" /></Link>
        <div className="flex items-center gap-2">
          <ThemeToggle iconOnly className="land-ghost land-icon" />
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, so the page can read ?open */}
          <a href="/?open=dashboard" className="land-ghost land-dash">Dashboard</a>
        </div>
      </header>
      <main className="legal">
        <h1>{title}</h1>
        <p className="legal-date">Last updated: {LEGAL_UPDATED}</p>
        <p className="legal-intro">{intro}</p>
        {sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2>{body}</section>)}
        <Link href="/" className="land-ghost">← Back to Mustar Plan</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
