import type { Metadata } from "next";
import QA from "@/views/QA";

export const metadata: Metadata = { title: "Q&A" };

export default function Page() {
  return <QA />;
}
