"use client";

import Image from "next/image";
import { useState } from "react";

const HEROES: Record<string, { src: string; alt: string }> = {
  Sunset: { src: "/img/people/sunset.jpg", alt: "A young woman in amber, planning her next goal" },
  Ocean: { src: "/img/people/ocean.jpg", alt: "A young man in blue, checking the time" },
  Rose: { src: "/img/people/rose.jpg", alt: "A young woman in rose, checking her plan" },
  Forest: { src: "/img/people/forest.jpg", alt: "A young woman in green, celebrating a finished goal" },
  Lavender: { src: "/img/people/lavender.jpg", alt: "A young woman in lavender, thinking through her plans" },
  Ruby: { src: "/img/people/ruby.jpg", alt: "A young man in red, ready for a bold move" },
  Blush: { src: "/img/people/blush.jpg", alt: "A young woman in blush pink, taking a quiet moment" },
  Sky: { src: "/img/people/sky.jpg", alt: "A young man in sky blue, planning his study" },
  Mint: { src: "/img/people/mint.jpg", alt: "A young woman in mint, looking ahead with confidence" },
};

/** One hero photo for the chosen colour. Clothes and accents match that palette. */
export function PeopleCollage({ palette, compact = false }: { palette: string; compact?: boolean }) {
  const hero = HEROES[palette] ?? HEROES.Sunset;
  const [missing, setMissing] = useState(""); // a photo that couldn't load is left out, not shown broken
  if (missing === hero.src) return null;
  return (
    <figure className={`mp-hero${compact ? " compact" : ""}`}>
      <Image
        src={hero.src}
        alt={hero.alt}
        width={832}
        height={1216}
        sizes={compact ? "(min-width:1024px) 28rem, 92vw" : "(min-width:1024px) 36vw, 92vw"}
        priority
        onError={() => setMissing(hero.src)}
      />
    </figure>
  );
}
