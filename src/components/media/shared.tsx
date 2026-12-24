"use client";

import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { Teammate } from "@/lib/media";
import { cn } from "@/lib/utils";

const NOBODY = "nobody";

export const useTeam = () => {
  const { data = [] } = useQuery({ queryKey: ["media-team"], queryFn: () => unwrap(api.get<Teammate[]>("media/team")) });
  return data;
};

/**
 * One of the team's lists. It refreshes on its own, because several people work in it at once,
 * and shows a change straight away while it is being saved.
 */
export function useTeamList<Item extends { id: string }>(resource: string) {
  const queryClient = useQueryClient();
  const queryKey = [resource];
  const query = useQuery({ queryKey, queryFn: () => unwrap(api.get<Item[]>(resource)), refetchInterval: 20_000 });
  const reload = () => queryClient.invalidateQueries({ queryKey });
  const onError = (error: Error) => {
    toast.error(error.message);
    return reload();
  };

  const add = useMutation({ mutationFn: (item: Partial<Item>) => unwrap(api.post<Item>(resource, item)), onSuccess: reload, onError });
  const change = useMutation({
    mutationFn: ({ id, ...changes }: Partial<Item> & { id: string }) => unwrap(api.patch<Item>(`${resource}/${id}`, changes)),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Item[]>(queryKey, (items) => items?.map((item) => (item.id === changes.id ? { ...item, ...changes } : item)));
    },
    onSuccess: reload,
    onError,
  });
  const remove = useMutation({ mutationFn: (id: string) => unwrap(api.remove(`${resource}/${id}`)), onSuccess: reload, onError });

  return { items: query.data ?? [], isPending: query.isPending, isError: query.isError, reload, add, change, remove };
}

interface PickProps<Key extends string> {
  id?: string;
  label?: string;
  value: Key;
  onChange: (value: Key) => void;
  items: readonly { key: Key; label: string }[];
  className?: string;
}

export function Pick<Key extends string>({ id, label, value, onChange, items, className }: PickProps<Key>) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as Key)}>
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.key} value={item.key}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface PersonPickProps {
  id?: string;
  label?: string;
  team: Teammate[];
  value: string | null;
  onChange: (id: string | null) => void;
  className?: string;
}

export const PersonPick = ({ team, value, onChange, ...rest }: PersonPickProps) => {
  const people = team.map((person) => ({ key: person.id, label: person.name }));
  // Someone who left the team keeps their old jobs until those are given to someone else.
  if (value && !team.some((person) => person.id === value)) people.push({ key: value, label: "Someone who left" });
  return (
    <Pick
      {...rest}
      value={value ?? NOBODY}
      onChange={(next) => onChange(next === NOBODY ? null : next)}
      items={[{ key: NOBODY, label: "Nobody yet" }, ...people]}
    />
  );
};

/** A row of choices where one is picked, for a handful of short options. */
export function Pills<Key extends string>({ label, value, onChange, items }: Omit<PickProps<Key>, "id" | "className"> & { label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={item.key === value}
          onClick={() => onChange(item.key)}
          className={cn(
            "min-h-11 rounded-full px-5 py-2 font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary",
            item.key === value ? "bg-foreground text-background" : "bg-secondary hover:bg-flame hover:text-flame-foreground"
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** One group of choices in a tool, under its own heading. */
export const Step = ({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) => (
  <fieldset className="min-w-0 space-y-3">
    <legend className="mb-3 text-xl font-bold">{title}</legend>
    {intro && <p className="-mt-2 text-muted-foreground">{intro}</p>}
    {children}
  </fieldset>
);

export const LoadState = ({ isError, onRetry }: { isError: boolean; onRetry: () => void }) =>
  isError ? (
    <p className="py-16 text-lg">
      We could not load this.{" "}
      <button type="button" onClick={onRetry} className="font-semibold text-primary underline underline-offset-4">
        Try again
      </button>
    </p>
  ) : (
    <p className="py-16 text-lg text-muted-foreground">Loading...</p>
  );
