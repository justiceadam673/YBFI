import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminQA from "@/views/AdminQA";

export const metadata: Metadata = { title: "Admin Q&A" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminQA />
    </AdminOnly>
  );
}
