import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { preload } from "react-dom";

import { ClientSetup } from "@/components/client-setup";
import { siteUrl } from "@/core/site";
import { OPENED_KEY, SEEN_CLASS } from "@/features/almirah/opened";

import "./globals.css";

const DESCRIPTION =
  "Bills, money, passwords and where you parked. Write it once, in English or Hinglish, and just ask when you need it.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "LIFE OS", template: "%s · LIFE OS" },
  description: DESCRIPTION,
  applicationName: "LIFE OS",
  openGraph: {
    type: "website",
    siteName: "LIFE OS",
    title: "LIFE OS: stop texting yourself",
    description: DESCRIPTION,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#d7e7ef",
  viewportFit: "cover", // lets the bottom bar reach the edge on iPhones
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // From proxy.ts. Inline scripts run only with this request's nonce.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // The English letters of both fonts, fetched alongside the page.
  for (const font of [
    "/fonts/anek-latin-v1.woff2",
    "/fonts/kalam-latin-v1.woff2",
  ]) {
    preload(font, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Before the first paint: the almirah already opened in this visit. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `try{sessionStorage.getItem("${OPENED_KEY}")&&document.documentElement.classList.add("${SEEN_CLASS}")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full">
        <ClientSetup />
        {children}
      </body>
    </html>
  );
}
