import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { dayKey } from "@/lib/dailyWalk";
import CornerMemberRecord from "@/views/CornerMemberRecord";

export const metadata: Metadata = { title: "Member of Billionaire's Corner" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const role = (await getCurrentUser())?.corner_role;
  if (!role) redirect("/billionaires-corner");
  return <CornerMemberRecord serverDay={dayKey(new Date())} role={role} id={(await params).id} />;
}
