import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/email";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin-", "/unsubscribe/"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
