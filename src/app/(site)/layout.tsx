import type { ReactNode } from "react";
import InstallPrompt from "@/components/InstallPrompt";
import TagNotice from "@/components/TagNotice";

/** Shared by every page. Page transitions belong here. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <InstallPrompt />
      <TagNotice />
    </>
  );
}
