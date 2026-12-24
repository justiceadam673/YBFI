"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerMessages } from "@/lib/cornerMessages";

const KEY = ["corner-messages"];

export const useCornerMessages = () => useQuery({ queryKey: KEY, queryFn: () => unwrap(api.get<CornerMessages>("corner/messages")) });

const useChange = <Input, Output>(mutationFn: (input: Input) => Promise<Output>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    onError: (error) => toast.error(error.message),
  });
};

export const useReadMessage = () => useChange((id: string) => unwrap(api.put(`corner/messages/${id}`, {})));

export const useDeleteMessage = () => useChange((id: string) => unwrap(api.remove(`corner/messages/${id}`)));

/** `to` is one person's id, or null for everyone. */
export const useSendMessage = () => useChange((message: { to: string | null; body: string }) => unwrap(api.post<{ people: number }>("corner/messages", message)));
