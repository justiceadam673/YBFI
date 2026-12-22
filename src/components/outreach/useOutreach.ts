"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { Allowance, Mailing, OptOut } from "@/lib/outreach";

export interface OutreachData {
  mailings: Mailing[];
  allowance: Allowance;
}

const KEY = ["outreach"];

/** Everything sent so far and what Gmail still allows today. */
export function useOutreach() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.get<OutreachData>("mailings")), refetchInterval: 60_000 });
  /** Shows a changed message straight away. */
  const put = (mailing: Mailing, allowance?: Allowance) =>
    queryClient.setQueryData<OutreachData>(KEY, (data) => {
      if (!data) return data;
      const known = data.mailings.some((item) => item.id === mailing.id);
      return {
        mailings: known ? data.mailings.map((item) => (item.id === mailing.id ? mailing : item)) : [mailing, ...data.mailings],
        allowance: allowance ?? data.allowance,
      };
    });
  return { ...query, put, reload: () => queryClient.invalidateQueries({ queryKey: KEY }) };
}

export const OPT_OUTS_KEY = ["opt-outs"];
export const useOptOuts = () => useQuery({ queryKey: OPT_OUTS_KEY, queryFn: () => unwrap(api.get<OptOut[]>("opt-outs")) });
