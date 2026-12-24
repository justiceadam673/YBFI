"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCornerMessages, useReadMessage } from "@/hooks/useCornerMessages";
import { formatMoment } from "@/lib/dates";

/** What the leaders wrote and this billionaire has not read yet. Shows nothing when there is none. */
export const NewMessages = () => {
  const { data } = useCornerMessages();
  const read = useReadMessage();
  const unread = data?.received.filter((message) => !message.read) ?? [];
  if (unread.length === 0) return null;
  return (
    <section aria-labelledby="new-messages" className="mb-10 rounded-[2rem] bg-sky p-6 text-sky-foreground sm:p-10">
      <h2 id="new-messages" className="text-3xl font-extrabold sm:text-4xl">
        {unread.length === 1 ? "A message for you" : `${unread.length} messages for you`}
      </h2>
      <ul className="mt-6 divide-y divide-current/25 border-y border-current/25">
        {unread.map((message) => (
          <li key={message.id} className="flex flex-wrap items-end justify-between gap-4 py-5">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-bold [overflow-wrap:anywhere]">
                {message.from}
                {message.everyone && ", to all billionaires"}
              </p>
              <p className="text-sm">{formatMoment(message.sent_at)}</p>
              <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{message.body}</p>
            </div>
            <Button disabled={read.isPending} aria-label={`I have read the message from ${message.from}`} onClick={() => read.mutate(message.id)}>
              <Check /> I have read it
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
