import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import CompleteDetails from "@/views/CompleteDetails";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (!user.needs_details) redirect("/");
  return <CompleteDetails />;
}
