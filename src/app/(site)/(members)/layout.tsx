import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/server/auth";

/** Pages in this folder need a signed-in member. */
export default async function MembersLayout({ children }: { children: ReactNode }) {
  if (!(await getCurrentUser())) redirect("/auth");
  return children;
}
