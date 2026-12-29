import type { Metadata, Viewport } from "next";
import { Kalam, Lexend } from "next/font/google";

import { AppProviders } from "@/components/providers/app-providers";

import "./globals.css";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: { default: "SkillSet: attend a class on anything", template: "%s | SkillSet" },
  description:
    "Type a topic and take a seat. An AI teacher runs a five-minute class just for you, with AI classmates who ask, joke and pass notes.",
};

export const viewport: Viewport = {
  themeColor: "#d3e6f0",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${lexend.variable} ${kalam.variable}`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
