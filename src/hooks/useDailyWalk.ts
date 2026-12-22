"use client";

import { useCallback, useMemo, useState } from "react";
import { useToday } from "@/hooks/useToday";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { dayKey, getDevotional, getStreak, DAILY_STEPS, type DailyProgress, type DailyStep } from "@/lib/dailyWalk";

export const useDailyWalk = (initialProgress: DailyProgress, serverDay: string) => {
  const todayKey = useToday(serverDay);
  const [progress, setProgress] = useState(initialProgress);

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
