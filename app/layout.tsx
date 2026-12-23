import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/Theme";
import { InstallPrompt } from "@/components/InstallPrompt";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://22-kibiru.vercel.app"),
  title: "22",
  description: "22 — the year of the first million. Goals, plans, habits and treats.",
  icons: { icon: [{ url: "/brand/favicon-32.png", sizes: "32x32" }, { url: "/brand/icon-192.png", sizes: "192x192" }], apple: "/brand/apple-icon.png" },
  appleWebApp: { capable: true, title: "22" },
};

export const viewport: Viewport = { themeColor: "#0b0603", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="bg-night text-cream font-sans antialiased"><ThemeProvider><InstallPrompt />{children}</ThemeProvider></body>
    </html>
  );
}
