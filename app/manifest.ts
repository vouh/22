import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mustar Plan",
    short_name: "Mustar Plan",
    description: "Your goals, daily habits and money in one place, in your own colours.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#001242",
    theme_color: "#001242",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's habits", url: "/?view=today" },
      { name: "Calendar", url: "/?view=calendar" },
      { name: "Results", url: "/?view=results" },
      { name: "Schedule", url: "/?view=schedule" },
      { name: "Money", url: "/?view=money" },
    ],
  };
}
