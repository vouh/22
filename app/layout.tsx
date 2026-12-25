import type { Metadata, Viewport } from "next";
import { Dancing_Script, Fraunces, Inter, Lora, Michroma, Nunito, Playfair_Display, Plus_Jakarta_Sans, Poppins, Quicksand, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/Theme";
import { InstallPrompt } from "@/components/InstallPrompt";
import { UpdatePrompt } from "@/components/UpdatePrompt";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
// The Mustar Plan wordmark (components/Brand.tsx).
const michroma = Michroma({ subsets: ["latin"], weight: "400", variable: "--font-michroma", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
// Choices on the Design page (lib/design.ts). Not preloaded: a browser only downloads the ones in use.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-poppins", display: "swap", preload: false });
const quicksand = Quicksand({ subsets: ["latin"], variable: "--font-quicksand", display: "swap", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap", preload: false });
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", display: "swap", preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], variable: "--font-dancing", display: "swap", preload: false });
const fonts = [jakarta, michroma, fraunces, inter, nunito, poppins, quicksand, grotesk, lora, playfair, dancing].map((f) => f.variable).join(" ");

/** Puts this device's remembered colours and fonts in place before the first paint, and keeps an early install offer for InstallPrompt. */
const BOOT = `try{var b=JSON.parse(localStorage.getItem("22.boot")),e=document.documentElement;if(b&&(b.theme==="light"||b.theme==="dark")){e.dataset.theme=b.theme;var v=b.vars&&typeof b.vars==="object"?b.vars:{};for(var k in v){if(/^--[a-z0-9-]{1,40}$/.test(k)&&typeof v[k]==="string"&&v[k].length<=160&&!/[;{}]|url\\s*\\(|expression/i.test(v[k]))e.style.setProperty(k,v[k])}}}catch(_){}addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installEvent=e});`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Mustar Plan", applicationName: "Mustar Plan",
  description: "Your goals, daily habits and money in one place, in your own colours.",
  icons: { icon: [{ url: "/brand/m-32.png", sizes: "32x32" }, { url: "/brand/m-192.png", sizes: "192x192" }], apple: "/brand/m-apple.png" },
  appleWebApp: { capable: true, title: "Mustar Plan" },
};

export const viewport: Viewport = { themeColor: "#0b0603", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fonts} suppressHydrationWarning>
      <body className="bg-night text-cream font-sans antialiased">
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <ThemeProvider><InstallPrompt /><UpdatePrompt />{children}</ThemeProvider>
      </body>
    </html>
  );
}
