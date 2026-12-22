import type { Metadata } from "next";
import { getCurrentUser } from "@/server/auth";
import PrivacyTerms from "@/views/PrivacyTerms";

export const metadata: Metadata = {
  title: "Privacy and terms",
  description: "What YBFI keeps about you, who can see it, and what we ask of everyone who uses this site.",
};

/** Open to everyone. Members see their own menu. */
export default async function PrivacyPage() {
  return <PrivacyTerms signedIn={Boolean(await getCurrentUser())} />;
}
