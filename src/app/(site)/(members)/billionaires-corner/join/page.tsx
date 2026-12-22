import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccount, inCorner } from "@/server/auth";
import JoinCorner from "@/views/JoinCorner";

export const metadata: Metadata = { title: "Join Billionaire's Corner" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const account = await getAccount();
  if (!account) redirect("/auth");
  if (inCorner(account)) redirect("/billionaires-corner");
  return <JoinCorner access={account.corner_access ?? null} />;
}
