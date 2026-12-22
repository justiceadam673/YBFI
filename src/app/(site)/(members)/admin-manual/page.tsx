import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminManual from "@/views/AdminManual";

export const metadata: Metadata = { title: "Learning manual" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminManual />
    </AdminOnly>
  );
}
