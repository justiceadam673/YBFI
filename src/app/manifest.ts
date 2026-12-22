import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "YBFI - Young Builders Foundation International",
    short_name: "YBFI",
    description: "Building believers through the Word of Faith and the release of the supernatural, with the Gospel, Growth, Gold and Generations.",
    theme_color: "#1023d5",
    background_color: "#ffffff",
    display: "standalone",
    orientation: "portrait",
    scope: "/",
    start_url: "/",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
