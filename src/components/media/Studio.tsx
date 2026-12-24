"use client";

import dynamic from "next/dynamic";

/** The studio is large, so it is fetched only when someone opens it. */
export const Studio = dynamic(() => import("@/components/media/studio/Editor").then((module) => module.Editor), {
  ssr: false,
  loading: () => <p className="py-16 text-lg text-muted-foreground">Opening the studio...</p>,
});
