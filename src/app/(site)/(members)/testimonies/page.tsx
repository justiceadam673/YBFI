import type { Metadata } from "next";
import Testimonies from "@/views/Testimonies";

export const metadata: Metadata = { title: "Testimonies" };

export default function Page() {
  return <Testimonies />;
}
