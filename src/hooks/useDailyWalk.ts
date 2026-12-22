"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { dayKey, getDevotional, getStreak, DAILY_STEPS, type DailyProgress, type DailyStep } from "@/lib/dailyWalk";

export const useDailyWalk = (initialProgress: DailyProgress, serverDay: string) => {
  const [todayKey, setTodayKey] = useState(serverDay);
  const [progress, setProgress] = useState(initialProgress);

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

  const today = useMemo(() => new Date(`${todayKey}T00:00:00`), [todayKey]);
  const doneSteps = useMemo(() => progress[todayKey] ?? [], [progress, todayKey]);

  const completeStep = useCallback(
    async (step: DailyStep) => {
      await unwrap(api.post("daily_walk", { day: todayKey, step }));
      setProgress((current) => {
        const done = current[todayKey] ?? [];
        return done.includes(step) ? current : { ...current, [todayKey]: [...done, step] };
      });
    },
    [todayKey]
  );

  return {
    today,
    devotional: getDevotional(today),
    progress,
    doneSteps,
    isComplete: DAILY_STEPS.every((step) => doneSteps.includes(step)),
    streak: getStreak(progress, today),
    completeStep,
  };
};
