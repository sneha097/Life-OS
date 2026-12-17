import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LIFE OS", template: "%s · LIFE OS" },
  description:
    "Everything you text yourself, kept where you can find it again.",
};

export const viewport: Viewport = {
  themeColor: "#d7e7ef",
  viewportFit: "cover", // lets the bottom bar reach the edge on iPhones
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
