import type { Metadata } from "next";
import { cornerPageUser } from "@/server/auth";
import FromLeaders from "@/views/FromLeaders";

export const metadata: Metadata = { title: "From your leaders" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { corner_role } = await cornerPageUser();
  return <FromLeaders role={corner_role} />;
}
