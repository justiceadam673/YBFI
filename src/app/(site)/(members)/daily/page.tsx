import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getDailyProgress, listPrayers } from "@/server/community";
import { dayKey } from "@/lib/dailyWalk";
import DailyWalk from "@/views/DailyWalk";

export const metadata: Metadata = { title: "Daily Walk" };
export const dynamic = "force-dynamic";

export default async function DailyWalkPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");

  const [progress, prayers] = await Promise.all([getDailyProgress(user.id), listPrayers(user.id)]);
  const prayer = prayers.find((item) => item.status === "open" && !item.is_mine && !item.prayed_by_me) ?? null;
  return <DailyWalk serverDay={dayKey(new Date())} progress={progress} prayer={prayer} />;
}
