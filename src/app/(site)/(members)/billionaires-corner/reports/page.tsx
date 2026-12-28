import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { dayKey } from "@/lib/dailyWalk";
import CornerReports from "@/views/CornerReports";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (!(await getCurrentUser())?.corner_role) redirect("/billionaires-corner");
  return <CornerReports serverDay={dayKey(new Date())} />;
}
