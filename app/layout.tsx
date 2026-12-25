import type { Metadata, Viewport } from "next";
import { Dancing_Script, Fraunces, Inter, Lora, Nunito, Playfair_Display, Plus_Jakarta_Sans, Poppins, Quicksand, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/Theme";
import { InstallPrompt } from "@/components/InstallPrompt";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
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
const fonts = [jakarta, fraunces, inter, nunito, poppins, quicksand, grotesk, lora, playfair, dancing].map((f) => f.variable).join(" ");

/** Puts this device's remembered colours and fonts in place before the first paint. */
const BOOT = `try{var b=JSON.parse(localStorage.getItem("22.boot")),e=document.documentElement;if(b){e.dataset.theme=b.theme;for(var k in b.vars)e.style.setProperty(k,b.vars[k])}}catch(_){}`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://22-kibiru.vercel.app"),
  title: "22",
  description: "22 — one year of goals, plans, habits and treats.",
  icons: { icon: [{ url: "/brand/favicon-32.png", sizes: "32x32" }, { url: "/brand/icon-192.png", sizes: "192x192" }], apple: "/brand/apple-icon.png" },
  appleWebApp: { capable: true, title: "22" },
};

export const viewport: Viewport = { themeColor: "#0b0603", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fonts} suppressHydrationWarning>
      <body className="bg-night text-cream font-sans antialiased">
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <ThemeProvider><InstallPrompt />{children}</ThemeProvider>
      </body>
    </html>
  );
}
