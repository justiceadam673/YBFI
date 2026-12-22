import type { Metadata } from "next";
import { nigeriaDay } from "@/lib/dates";
import BookOfTheDay from "@/views/BookOfTheDay";

export const metadata: Metadata = { title: "Book of the day" };
export const dynamic = "force-dynamic";

export default function Page() {
  return <BookOfTheDay day={nigeriaDay()} />;
}
