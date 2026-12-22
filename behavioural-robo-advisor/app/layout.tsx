import type { Metadata, Viewport } from "next";
import "@fontsource-variable/baloo-2";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nerve check: a behavioural robo-advisor",
  description: "Play three experiments and ten simulated years of money, then see whether what you say about risk matches what you do and what a household can afford.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
