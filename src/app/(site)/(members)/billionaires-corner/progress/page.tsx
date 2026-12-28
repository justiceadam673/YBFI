import type { Metadata } from "next";
import { cornerPageUser } from "@/server/auth";
import { getTracker } from "@/server/tracker";
import { dayKey } from "@/lib/dailyWalk";
import MyProgress from "@/views/MyProgress";

export const metadata: Metadata = { title: "My progress" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await cornerPageUser();
  return <MyProgress serverDay={dayKey(new Date())} tracker={await getTracker(user.id)} />;
}
