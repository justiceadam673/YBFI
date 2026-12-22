"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

const PUBLIC_PATHS = ["/", "/auth", "/reset-password", "/vision", "/privacy", "/partner"];

/**
 * Whether to show the member menus. The session loads in the browser, so until
 * then this uses what the page knows, or whether the page is for members only.
 */
export const useSignedIn = (known?: boolean) => {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  if (isLoading) return known ?? !(PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/unsubscribe/"));
  return Boolean(user);
};

/** The home page differs for members and visitors. Reload it after signing in or out. */
export const useSessionSync = (renderedSignedIn: boolean) => {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const outOfDate = !isLoading && Boolean(user) !== renderedSignedIn;
  useEffect(() => {
    if (outOfDate) router.refresh();
  }, [outOfDate, router]);
};
