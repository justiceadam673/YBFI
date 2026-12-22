import type { Metadata } from "next";
import GospelBuddy from "@/views/GospelBuddy";

export const metadata: Metadata = { title: "GospelBuddy.AI" };

export default function Page() {
  return <GospelBuddy />;
}
