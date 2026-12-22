import type { Metadata } from "next";
import { latestRecordings } from "@/server/telegram";
import Messages from "@/views/Messages";

export const metadata: Metadata = { title: "Messages" };

export default async function Page() {
  return <Messages recordings={await latestRecordings(4)} />;
}
