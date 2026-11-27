import type { Metadata, Viewport } from "next";
import { Fredoka, Lilita_One } from "next/font/google";
import "./globals.css";

const lilita = Lilita_One({ weight: "400", subsets: ["latin"], variable: "--font-lilita" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });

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
    <html lang="en" className={`${lilita.variable} ${fredoka.variable}`}>
      <body>{children}</body>
    </html>
  );
}
