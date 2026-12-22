import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminUsers from "@/views/AdminUsers";

export const metadata: Metadata = { title: "Manage Users" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminUsers />
    </AdminOnly>
  );
}
