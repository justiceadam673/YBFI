"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { Habit, Tracker, TrackerDay } from "@/lib/habits";

const TRACKER_KEY = ["tracker"];
const EMPTY_DAY: TrackerDay = { counts: {}, plans: {}, walk: [], money: {}, review: null, goals: {} };

export const useRefreshTracker = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TRACKER_KEY });
};

export const useTracker = (initialData: Tracker) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshTracker();
  const { data: tracker } = useQuery({
    queryKey: TRACKER_KEY,
    queryFn: () => unwrap(api.get<Tracker>("tracker")), initialData,
    // Opens the day soon after the super admin has decided.
    refetchInterval: ({ state }) => (Object.values(state.data?.days ?? {}).some((day) => day.verdict === "waiting") ? 30_000 : false),
  });

  const setCount = useMutation({
    // One at a time and in order, so that quick taps can't overtake each other.
    scope: { id: "tracker-count" },
    mutationFn: (entry: { day: string; key: string; count: number }) => unwrap(api.post("tracker", entry)),
    onMutate: async ({ day, key, count }) => {
      await queryClient.cancelQueries({ queryKey: TRACKER_KEY });
      queryClient.setQueryData<Tracker>(TRACKER_KEY, (current) => {
        if (!current) return current;
        const found = current.days[day] ?? EMPTY_DAY;
        return { ...current, days: { ...current.days, [day]: { ...found, counts: { ...found.counts, [key]: count } } } };
      });
    },
    onError: (error) => toast.error(error.message),
    // While more taps wait to be saved, an answer from the server would show an older count.
    onSettled: () => (queryClient.isMutating({ mutationKey: TRACKER_KEY }) === 1 ? refresh() : undefined),
    mutationKey: TRACKER_KEY,
  });

  const saveHabits = useMutation({
    mutationFn: (entry: { day: string; habits: Habit[] }) => unwrap(api.put("tracker", entry)),
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  return { tracker, setCount, saveHabits };
};
