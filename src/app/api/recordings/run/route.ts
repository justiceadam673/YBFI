import { after } from "next/server";
import { route } from "@/server/http";
import { listenToWaiting } from "@/server/listener";

export const maxDuration = 300;

/**
 * Goes on with the recordings that have no text or notes yet. The site calls it after an upload, and Vercel a few
 * times a day (see vercel.json). Anyone may call it: it takes no input, and one recording is worked on at a time.
 */
const run = route(async () => {
  after(() => listenToWaiting().catch((error) => console.error("Listening to recordings failed", error)));
});

export const POST = run;
export const GET = run;
