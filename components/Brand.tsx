import Image from "next/image";
import logo from "@/public/brand/logo.webp";
import { SITE_NAME } from "@/lib/plans";

/** Mustar's own star: five points, tilted, with one arm reaching up. Drawn in a 100 x 100 box. */
export const STAR = "M30.0 15.4 52.1 30.1 90.1 5.4 69.6 45.8 86.5 66.3 60.0 67.3 45.8 89.8 36.6 64.9 10.9 58.3 31.7 41.9Z";

/** The "a" of the name: an open arch with the rising star under it. */
const arch = (
  <svg viewBox="0 0 100 72" aria-hidden="true">
    <path className="mp-arch" d="M7 72 36 19Q50-5 64 19L93 72" />
    <g className="mp-star" transform="translate(48.5 58) scale(.38) translate(-50 -50)"><path d={STAR} /></g>
  </svg>
);

/** The owner's pages keep the 22 logo; everyone else sees the site's own name. */
export function Brand({ owner = false, className = "", mark = "", iconOnly = false }: { owner?: boolean; /** Size of the 22 logo. */ className?: string; /** Text size of the name. */ mark?: string; iconOnly?: boolean }) {
  if (owner) return <Image src={logo} alt="22" className={`brand-logo h-auto ${className}`} priority />;
  return (
    <span className={`mp-mark ${mark}`} role="img" aria-label={SITE_NAME}>
      {iconOnly ? arch : <span aria-hidden="true">Must{arch}r Plan</span>}
    </span>
  );
}
