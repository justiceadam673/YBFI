import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminAnnouncements from "@/views/AdminAnnouncements";

export const metadata: Metadata = { title: "Admin News" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminAnnouncements />
    </AdminOnly>
  );
}
