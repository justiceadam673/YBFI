import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { HttpError } from "@/server/http";
import { getChapter } from "@/server/manual";
import { getTracker } from "@/server/tracker";
import { dayKey } from "@/lib/dailyWalk";
import { isCommitted } from "@/lib/habits";
import ManualChapter from "@/views/ManualChapter";

export const metadata: Metadata = { title: "Learning manual" };
export const dynamic = "force-dynamic";

const MANUAL = "/billionaires-corner/manual";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (!isCommitted(await getTracker(user.id), dayKey(new Date()))) redirect(MANUAL);
  const chapter = await getChapter(user.id, (await params).id).catch((error) => {
    if (error instanceof HttpError) return null;
    throw error;
  });
  if (!chapter) redirect(MANUAL);
  return <ManualChapter key={chapter.id} chapter={chapter} />;
}
