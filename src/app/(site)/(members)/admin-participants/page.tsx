import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminParticipants from "@/views/AdminParticipants";

export const metadata: Metadata = { title: "Participants" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminParticipants />
    </AdminOnly>
  );
}
