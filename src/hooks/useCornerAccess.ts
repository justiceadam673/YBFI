"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerPerson } from "@/lib/corner";

/** Lets someone into Billionaire's Corner or keeps them out. Only its leaders may. */
export const useCornerAccess = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ person, approved }: { person: Pick<CornerPerson, "id" | "name">; approved: boolean }) => unwrap(api.put(`corner/access/${person.id}`, { approved })),
    onSuccess: async (_, { person, approved }) => {
      await queryClient.invalidateQueries({ queryKey: ["corner-members"] });
      toast.success(approved ? `${person.name} can now open the Corner.` : `${person.name} can't open the Corner.`);
    },
    onError: (error) => toast.error(error.message),
  });
};
