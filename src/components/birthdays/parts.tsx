"use client";

import { type FormEvent, useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flame } from "@/components/site/Flame";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { type Birthday, WISH_LIMIT } from "@/lib/birthdays";
import { unwrap } from "@/lib/community";
import { birthday as dayAndMonth } from "@/lib/details";

export const QUERY_KEY = ["birthdays"];

export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;

/** The day as "24 December". */
export const dateOf = (item: Birthday) => dayAndMonth(Number(item.day.slice(8, 10)), Number(item.day.slice(5, 7)));

export const PrayButton = ({ item }: { item: Birthday }) => {
  const queryClient = useQueryClient();
  const pray = useMutation({
    mutationFn: () => unwrap(api.post(`birthdays/${item.id}/pray`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    onError: (error) => toast.error(error.message),
  });
  const prayed = item.prayed_by_me || pray.isPending;
  return (
    <button
      type="button"
      disabled={prayed}
      onClick={() => pray.mutate()}
      className="group flex items-center gap-4 rounded-2xl text-left text-primary focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <Flame fill={prayed ? 1 : 0} className="h-16 shrink-0 transition-transform duration-500 group-enabled:group-hover:scale-110" />
      <span>
        <span className="block text-lg font-bold">{prayed ? `You prayed for ${firstNameOf(item.name)}` : `I prayed for ${firstNameOf(item.name)}`}</span>
        {item.prayer_count > 0 && (
          <span className="block text-muted-foreground">
            {item.prayer_count} {item.prayer_count === 1 ? "person" : "people"} prayed
          </span>
        )}
      </span>
    </button>
  );
};

export const WishForm = ({ item, onSent }: { item: Birthday; onSent: () => void }) => {
  const queryClient = useQueryClient();
  const fieldId = useId();
  const [text, setText] = useState("");
  const send = useMutation({
    mutationFn: () => unwrap(api.post(`birthdays/${item.id}/wishes`, { text })),
    onSuccess: () => {
      setText("");
      onSent();
      return queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Label htmlFor={fieldId} className="text-base font-bold">
        {item.is_mine ? "Say thank you to the family" : `Write a wish or a prayer for ${firstNameOf(item.name)}`}
      </Label>
      <Textarea id={fieldId} className="mt-2" rows={3} required maxLength={WISH_LIMIT} value={text} onChange={(event) => setText(event.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" size="lg" disabled={send.isPending}>
          {send.isPending ? "Sending..." : "Send"}
        </Button>
        <p className="text-sm text-muted-foreground">Every member can read this.</p>
      </div>
    </form>
  );
};
