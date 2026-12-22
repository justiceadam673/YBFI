"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { startOfDay, type ReadingPlan } from "@/lib/readingPlans";

const PLANS_KEY = ["reading-plans"];

export const useReadingPlans = (initialData: ReadingPlan[]) =>
  useQuery({ queryKey: PLANS_KEY, queryFn: () => unwrap(api.get<ReadingPlan[]>("reading_plans")), initialData }).data;

export const useRefreshPlans = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PLANS_KEY });
};

/** Saves how far the member has read, with a note when that finishes today's reading. The page shows it at once and puts it back if saving fails. */
export const useSaveProgress = (plan: ReadingPlan, today: string) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshPlans();
  return useMutation({
    // One at a time and in order, so that the last tap is the one that stays.
    scope: { id: `progress-${plan.id}` },
    mutationFn: (progress: { position: number; note?: string }) =>
      unwrap(api.post<ReadingPlan>(`reading_plans/${plan.id}/progress`, { day: today, ...progress })),
    onMutate: async ({ position }) => {
      await queryClient.cancelQueries({ queryKey: PLANS_KEY });
      queryClient.setQueryData<ReadingPlan[]>(PLANS_KEY, (plans) =>
        plans?.map((item) =>
          item.id === plan.id ? { ...item, position, day_start: { day: today, position: startOfDay(item, today) } } : item
        )
      );
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });
};
