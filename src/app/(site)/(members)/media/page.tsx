import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth";
import Media from "@/views/Media";
import MediaClosed from "@/views/MediaClosed";

export const metadata: Metadata = { title: "Media team" };

export default async function Page() {
  return (await getCurrentUser())?.is_media ? <Media /> : <MediaClosed />;
}
