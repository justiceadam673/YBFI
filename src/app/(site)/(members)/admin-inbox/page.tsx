import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminInbox from "@/views/AdminInbox";

export const metadata: Metadata = { title: "Inbox" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminInbox />
    </AdminOnly>
  );
}
