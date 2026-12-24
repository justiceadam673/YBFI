import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/server/auth";

/** Pages in this folder need a signed-in member who has filled in their details. */
export default async function MembersLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (user.needs_details) redirect("/details");
  return children;
}
