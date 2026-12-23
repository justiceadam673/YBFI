import type { Metadata } from "next";
import Auth from "@/views/Auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function Page() {
  return <Auth />;
}
