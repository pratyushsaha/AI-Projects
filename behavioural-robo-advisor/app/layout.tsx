import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anek-latin";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nerve check: a behavioural robo-advisor",
  description: "Chat a little, play three short games, and get a portfolio that fits your life. Then see how it copes when life happens.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
