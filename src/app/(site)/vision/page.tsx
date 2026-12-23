import { publicPage } from "@/lib/seo";
import { getCurrentUser } from "@/server/auth";
import OurVision from "@/views/OurVision";

export const metadata = publicPage({
  title: "Our Vision",
  description: "The vision and core values of Young Builders Foundation International: the Gospel, Growth, Gold and Generations.",
  path: "/vision",
});

/** Open to everyone. Members see their own menu. */
export default async function VisionPage() {
  return <OurVision signedIn={Boolean(await getCurrentUser())} />;
}
