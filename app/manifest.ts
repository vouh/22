import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "22 — Year of the First Million",
    short_name: "22",
    description: "Goals, plans, daily habits with treats, and reminders for the year of the first million.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0603",
    theme_color: "#0b0603",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's habits", url: "/?view=today" },
      { name: "Calendar", url: "/?view=calendar" },
      { name: "Results", url: "/?view=results" },
      { name: "Log money", url: "/?view=money" },
    ],
  };
}
