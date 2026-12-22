import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/email";

/** Only the pages a visitor can open without signing in. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl() }, { url: `${siteUrl()}/vision` }, { url: `${siteUrl()}/privacy` }, { url: `${siteUrl()}/partner` }, { url: `${siteUrl()}/auth` }];
}
