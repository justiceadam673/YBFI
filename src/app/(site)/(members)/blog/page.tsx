import type { Metadata } from "next";
import Blog from "@/views/Blog";

export const metadata: Metadata = { title: "Blog" };

export default function Page() {
  return <Blog />;
}
