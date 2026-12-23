import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/email";

/** The pages worth finding on Google. Members' pages need sign-in, so Google can't read them. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl() }, { url: `${siteUrl()}/vision` }, { url: `${siteUrl()}/privacy` }, { url: `${siteUrl()}/partner` }];
}
