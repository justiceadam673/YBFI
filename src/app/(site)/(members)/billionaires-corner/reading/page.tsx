import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { listPlans } from "@/server/readingPlans";
import { getTracker } from "@/server/tracker";
import { dayKey } from "@/lib/dailyWalk";
import { suggestedBooks } from "@/data/suggestedBooks";
import ReadingPlans from "@/views/ReadingPlans";

export const metadata: Metadata = { title: "Reading plans" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  const [tracker, plans, { book }] = await Promise.all([getTracker(user.id), listPlans(user.id), searchParams]);
  return <ReadingPlans serverDay={dayKey(new Date())} tracker={tracker} plans={plans} book={suggestedBooks.find((item) => item.id === book) ?? null} />;
}
