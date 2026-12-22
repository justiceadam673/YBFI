import type { ReactNode } from "react";
import InstallPrompt from "@/components/InstallPrompt";
import { PageTransitionProvider } from "@/components/site/PageTransition";
import TagNotice from "@/components/TagNotice";

/** Shared by every page. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <PageTransitionProvider>
      {children}
      <InstallPrompt />
      <TagNotice />
    </PageTransitionProvider>
  );
}
