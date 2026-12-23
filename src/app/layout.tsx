import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import { MINISTRY_NAME } from "@/lib/ministry";
import { WHATSAPP_GROUP } from "@/lib/navigation";
import { SITE_DESCRIPTION } from "@/lib/seo";
import { TELEGRAM_CHANNEL } from "@/lib/telegram";
import { siteUrl } from "@/server/email";
import Providers from "./providers";
import "./globals.css";

// Downloaded when the site is built and served from this site, not from Google.
// The width axis lets the animations stretch large words.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `YBFI | ${MINISTRY_NAME}`, template: "%s | YBFI" },
  description: SITE_DESCRIPTION,
  applicationName: "YBFI",
  authors: [{ name: MINISTRY_NAME }],
  appleWebApp: { capable: true, title: "YBFI", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1023d5" };

/** Tells Google the site's name, and who it belongs to. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteUrl()}/#website`,
      name: "YBFI",
      alternateName: [MINISTRY_NAME, "Young Builders Foundation", "Young Builders"],
      url: `${siteUrl()}/`,
      publisher: { "@id": `${siteUrl()}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${siteUrl()}/#organization`,
      name: MINISTRY_NAME,
      alternateName: "YBFI",
      url: `${siteUrl()}/`,
      logo: `${siteUrl()}/icons/icon-512.png`,
      description: SITE_DESCRIPTION,
      foundingDate: "2020",
      sameAs: [`https://t.me/${TELEGRAM_CHANNEL}`, WHATSAPP_GROUP],
    },
  ],
};

const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body>
        {/* Sets the saved theme before the first paint, so dark mode doesn't flash white. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
