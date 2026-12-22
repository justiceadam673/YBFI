import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth";
import OurVision from "@/views/OurVision";

export const metadata: Metadata = {
  title: "Our Vision",
  description: "The vision and core values of Young Builders Foundation International: the Gospel, Growth, Gold and Generations.",
};

/** Open to everyone. Members see their own menu. */
export default async function VisionPage() {
  return <OurVision signedIn={Boolean(await getCurrentUser())} />;
}
