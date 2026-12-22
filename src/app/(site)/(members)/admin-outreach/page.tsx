import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminOutreach from "@/views/AdminOutreach";

export const metadata: Metadata = { title: "Email and WhatsApp" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminOutreach />
    </AdminOnly>
  );
}
