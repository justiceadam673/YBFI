import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The program that cuts recordings into parts has to travel with the routes that listen to them.
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: Object.fromEntries(["/api/recordings/run", "/api/media/voice", "/api/media/voice/words"].map((route) => [route, ["./node_modules/ffmpeg-static/ffmpeg"]])),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
      // Browsers must always be able to pick up a new service worker.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default config;
