import type { Metadata } from "next";
import AdminOnly from "@/components/AdminOnly";
import AdminLetters from "@/views/AdminLetters";

export const metadata: Metadata = { title: "Letters" };

export default function Page() {
  return (
    <AdminOnly>
      <AdminLetters />
    </AdminOnly>
  );
}
