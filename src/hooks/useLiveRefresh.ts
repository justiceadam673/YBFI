import { useEffect, useRef } from "react";

/** Calls `refresh` every so often while the page is visible, and when the person comes back to it. */
export function useLiveRefresh(refresh: () => void, enabled = true, seconds = 20) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    const timer = setInterval(run, seconds * 1000);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [enabled, seconds]);
}
