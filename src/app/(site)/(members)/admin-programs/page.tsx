import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminPrograms from "@/views/AdminPrograms";

export const metadata: Metadata = { title: "Manage Programmes" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminPrograms />
    </AdminOnly>
  );
}
