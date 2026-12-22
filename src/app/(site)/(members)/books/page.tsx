import type { Metadata } from "next";
import Books from "@/views/Books";

export const metadata: Metadata = { title: "Books" };

export default function Page() {
  return <Books />;
}
