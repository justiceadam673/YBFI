import type { Metadata } from "next";
import Auth from "@/views/Auth";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <Auth />;
}
