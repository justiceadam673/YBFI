import type { Metadata } from "next";
import InstallApp from "@/views/InstallApp";

export const metadata: Metadata = { title: "Install App" };

export default function Page() {
  return <InstallApp />;
}
