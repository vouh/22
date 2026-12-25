"use client";

import Image from "next/image";

type Hero = { src: string; alt: string; width: number; height: number };

/** One cutout hero per colour. Lavender keeps the original purple photo of the two people. */
const HEROES: Record<string, Hero> = {
  Lavender: { src: "/img/people/lavender-hero-v2.webp", alt: "Two people planning their goals together, in the original purple", width: 1513, height: 936 },
  Sunset: { src: "/img/people/sunset-hero-v2.webp", alt: "A young woman in amber, with her goal bubbles", width: 991, height: 941 },
  Blush: { src: "/img/people/blush-hero-v2.webp", alt: "A young woman in blush, with her goal bubbles", width: 991, height: 941 },
  Rose: { src: "/img/people/rose-hero-v2.webp", alt: "Two people planning their goals together, in rose", width: 1513, height: 936 },
  Ruby: { src: "/img/people/ruby-hero-v2.webp", alt: "A young woman celebrating a finished goal, in ruby", width: 1613, height: 941 },
  Forest: { src: "/img/people/forest-hero-v2.webp", alt: "A young woman celebrating a finished goal, in green", width: 1613, height: 941 },
  Sky: { src: "/img/people/sky-hero-v2.webp", alt: "A young man checking the time, with reminder bubbles", width: 1291, height: 933 },
  Ocean: { src: "/img/people/ocean-hero-v2.webp", alt: "A young man checking his progress, in ocean blue", width: 1599, height: 941 },
  Mint: { src: "/img/people/mint-hero-v2.webp", alt: "A young man checking his progress, in mint", width: 1599, height: 941 },
};

export function PeopleCollage({ palette, compact = false }: { palette: string; compact?: boolean }) {
  const hero = HEROES[palette] ?? HEROES.Lavender;
  const wide = hero.width / hero.height > 1.25;
  return (
    <figure className={`mp-hero cutout${wide ? " wide" : ""}${compact ? " compact" : ""}`}>
      <Image
        src={hero.src}
        alt={hero.alt}
        width={hero.width}
        height={hero.height}
        sizes={compact ? "(min-width:1024px) 28rem, 92vw" : "(min-width:1024px) 46vw, 94vw"}
        preload
      />
    </figure>
  );
}
