import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: {
    default: "Cognivo — swap a scroll for something that counts",
    template: "%s · Cognivo",
  },
  description:
    "A daily aptitude challenge, adaptive free play and quick brain games. The antidote to brain rot — a few minutes a day.",
  applicationName: "Cognivo",
  appleWebApp: { capable: true, title: "Cognivo", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFBF3" },
    { media: "(prefers-color-scheme: dark)", color: "#14151F" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-surface font-sans text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
