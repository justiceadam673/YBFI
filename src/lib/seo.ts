import type { Metadata } from "next";
import { MINISTRY_NAME } from "@/lib/ministry";

export const SITE_DESCRIPTION =
  "YBFI (Young Builders Foundation International) is a family of young people building believers through the Word of Faith and the release of the supernatural.";

/** The picture shown when a link to the site is shared. */
const shareImage = { url: "/images/share.jpg", width: 1200, height: 630, alt: `Young members of ${MINISTRY_NAME}` };

interface PublicPage {
  /** Left out on the front page, which carries the ministry's own name. */
  title?: string;
  description: string;
  path: string;
}

/** What Google and shared links show for a page anyone can open. Add the page to `src/app/sitemap.ts` too. */
export function publicPage({ title, description, path }: PublicPage): Metadata {
  const shareTitle = title ? `${title} | YBFI` : `YBFI | ${MINISTRY_NAME}`;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "YBFI", locale: "en", title: shareTitle, description, url: path, images: [shareImage] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [shareImage] },
  };
}
