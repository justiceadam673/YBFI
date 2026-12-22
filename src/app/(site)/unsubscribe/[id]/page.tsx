import type { Metadata } from "next";
import Unsubscribe from "@/views/Unsubscribe";

export const metadata: Metadata = { title: "Stop emails", referrer: "no-referrer", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Unsubscribe id={(await params).id} />;
}
