import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { dayKey } from "@/lib/dailyWalk";
import CornerMembers from "@/views/CornerMembers";

export const metadata: Metadata = { title: "Members of Billionaire's Corner" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const role = (await getCurrentUser())?.corner_role;
  if (!role) redirect("/billionaires-corner");
  return <CornerMembers serverDay={dayKey(new Date())} role={role} />;
}
