import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, VT323 } from "next/font/google";
import "./globals.css";

const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });
const display = VT323({ variable: "--font-vt323", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "CyberhackerWarfare4000",
  description: "A multiplayer text hacker RPG. Hack, defraud and outlast your friends.",
};

export const viewport: Viewport = {
  themeColor: "#040805",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mono.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
