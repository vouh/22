import Link from "next/link";
import { Brand } from "./Brand";

/** Foot of every page people see before signing in. `newTab` keeps the page underneath open. */
export function SiteFooter({ newTab = false }: { newTab?: boolean }) {
  const tab = newTab ? { target: "_blank" } : {};
  return (
    <footer className="site-foot">
      <p className="site-foot-name">© <span suppressHydrationWarning>{new Date().getFullYear()}</span> <Brand /> All rights reserved.</p>
      <div className="site-foot-by">
        <p>This website is powered by</p>
        <a href="https://spectretechltd.com" target="_blank" rel="noopener" aria-label="Spectre Tech Limited"><span className="neon" aria-hidden="true">Spe<i>ctr</i>e Tech Lim<i>it</i>ed ↗</span></a>
      </div>
      <nav aria-label="Legal">
        <Link href="/privacy" {...tab}>Privacy<span className="site-foot-wide"> Policy</span></Link>
        <Link href="/terms" {...tab}>Terms<span className="site-foot-wide"> of Use</span></Link>
      </nav>
    </footer>
  );
}
