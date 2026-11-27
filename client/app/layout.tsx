import type { Metadata, Viewport } from "next";
import { Fredoka, Lilita_One, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";

const lilita = Lilita_One({ weight: "400", subsets: ["latin"], variable: "--font-lilita" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });
// Fallback for Ethiopic only: Latin text keeps the cartoon fonts, and with preload off
// the file is downloaded only when Ethiopic characters are actually on screen.
const ethiopic = Noto_Sans_Ethiopic({ subsets: ["ethiopic"], variable: "--font-ethiopic", preload: false });

export const metadata: Metadata = {
  title: "Mojimime",
  description: "Describe it with emojis only. A real-time party game for 2–10 friends.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4F7CFF",
  // keyboard shrinks the layout viewport so bottom inputs stay visible
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${lilita.variable} ${fredoka.variable} ${ethiopic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
