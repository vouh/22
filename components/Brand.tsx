import Image from "next/image";
import logo from "@/public/brand/logo.png";
import { SITE_NAME } from "@/lib/plans";

/** The "a" of the name: an open arch with a four-point star under it. */
const arch = (
  <svg viewBox="0 0 100 72" aria-hidden="true">
    <path className="mp-arch" d="M7 72 36 19Q50-5 64 19L93 72" />
    <path className="mp-star" d="M50 34Q52.5 51.5 68 54 52.5 56.5 50 74 47.5 56.5 32 54 47.5 51.5 50 34Z" />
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
