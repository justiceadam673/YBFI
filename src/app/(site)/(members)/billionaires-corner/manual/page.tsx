import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { listChapters } from "@/server/manual";
import { getTracker } from "@/server/tracker";
import { dayKey } from "@/lib/dailyWalk";
import LearningManual from "@/views/LearningManual";

export const metadata: Metadata = { title: "Learning manual" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  const [tracker, chapters] = await Promise.all([getTracker(user.id), listChapters(user.id)]);
  return <LearningManual serverDay={dayKey(new Date())} tracker={tracker} chapters={chapters} />;
}
