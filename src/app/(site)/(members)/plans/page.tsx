import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { listPlans } from "@/server/readingPlans";
import { dayKey } from "@/lib/dailyWalk";
import ReadingPlans from "@/views/ReadingPlans";

export const metadata: Metadata = { title: "Reading plans" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  return <ReadingPlans serverDay={dayKey(new Date())} plans={await listPlans(user.id)} />;
}
