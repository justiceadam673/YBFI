import type { Metadata } from "next";
import { cornerPageUser } from "@/server/auth";
import { nigeriaDay } from "@/lib/dates";
import BookOfTheDay from "@/views/BookOfTheDay";

export const metadata: Metadata = { title: "Book of the day" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await cornerPageUser();
  return <BookOfTheDay day={nigeriaDay()} />;
}
