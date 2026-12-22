import type { Metadata } from "next";
import PrayerRequests from "@/views/PrayerRequests";

export const metadata: Metadata = { title: "Prayer Requests" };

export default function Page() {
  return <PrayerRequests />;
}
