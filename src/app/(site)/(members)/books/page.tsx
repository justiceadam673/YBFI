import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import Books from "@/views/Books";

export const metadata: Metadata = { title: "Books" };

/** The library of Billionaire's Corner. Admins may open it too, because they add the books. */
export default async function Page() {
  const user = await getCurrentUser();
  if (!user?.in_corner && user?.role !== "admin") redirect("/billionaires-corner/join");
  return <Books />;
}
