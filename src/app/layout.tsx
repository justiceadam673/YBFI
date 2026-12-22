import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { siteUrl } from "@/server/email";
import Providers from "./providers";
import "./globals.css";

// Downloaded when the site is built and served from this site, not from Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

const title = "YBFI - Young Builders Foundation International | Youth Empowerment & Faith Ministry";
const description =
  "YBFI (Young Builders Foundation International) empowers youth through faith, mentorship, and community engagement. Join our ministry to build your future with purpose and faith.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: title, template: "%s | YBFI" },
  description,
  applicationName: "YBFI",
  authors: [{ name: "Young Builders Foundation International" }],
  keywords: ["YBFI", "Young Builders Foundation International", "youth ministry", "youth empowerment", "Christian youth organization", "youth mentorship"],
  openGraph: { type: "website", siteName: "YBFI", title: "YBFI - Young Builders Foundation International", description, images: ["/images/gallery/youth-outdoor-1.jpg"] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "YBFI", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#3B82F6" };

const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Young Builders Foundation International",
  alternateName: "YBFI",
  url: siteUrl(),
  logo: `${siteUrl()}/icons/icon-512.png`,
  description,
  foundingDate: "2020",
  sameAs: ["https://chat.whatsapp.com/DzxsuHOQQpo6II0RK22VN0"],
};

const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <body>
        {/* Sets the saved theme before the first paint, so dark mode doesn't flash white. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
