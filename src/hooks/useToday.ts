"use client";

import { useEffect, useState } from "react";
import { dayKey } from "@/lib/dailyWalk";

/** Today as yyyy-MM-dd on the member's own clock. */
export const useToday = (serverDay: string) => {
  const [todayKey, setTodayKey] = useState(serverDay);

  // The server may be on a different calendar day, and an installed app can
  // stay open overnight, so follow the member's own clock.
  useEffect(() => {
    const refresh = () => setTodayKey(dayKey(new Date()));
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return todayKey;
};
