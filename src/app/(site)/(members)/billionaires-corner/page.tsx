import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { listPlans } from "@/server/readingPlans";
import { getTracker } from "@/server/tracker";
import { dayKey } from "@/lib/dailyWalk";
import BillionairesCorner from "@/views/BillionairesCorner";

export const metadata: Metadata = { title: "Billionaire's Corner" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  const [tracker, plans] = await Promise.all([getTracker(user.id), listPlans(user.id)]);
  return <BillionairesCorner serverDay={dayKey(new Date())} tracker={tracker} plans={plans} />;
}
