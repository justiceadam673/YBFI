import type { Metadata } from "next";
import { cornerPageUser } from "@/server/auth";
import { getTracker } from "@/server/tracker";
import { getWealth } from "@/server/wealth";
import { dayKey } from "@/lib/dailyWalk";
import WealthRecord from "@/views/WealthRecord";

export const metadata: Metadata = { title: "Wealth" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await cornerPageUser();
  const [tracker, wealth] = await Promise.all([getTracker(user.id), getWealth(user.id)]);
  return <WealthRecord serverDay={dayKey(new Date())} tracker={tracker} wealth={wealth} />;
}
