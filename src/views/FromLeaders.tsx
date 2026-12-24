"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { NewMessages } from "@/components/corner/NewMessages";
import { WriteMessage } from "@/components/corner/WriteMessage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useCornerMessages, useDeleteMessage } from "@/hooks/useCornerMessages";
import type { CornerRole } from "@/lib/corner";
import type { SentMessage } from "@/lib/cornerMessages";
import { formatMoment } from "@/lib/dates";

const Sent = ({ messages, isSuper }: { messages: SentMessage[]; isSuper: boolean }) => {
  const remove = useDeleteMessage();
  const [asking, setAsking] = useState<SentMessage | null>(null);
  return (
    <section aria-labelledby="sent-messages" className="mt-16">
      <h2 id="sent-messages" className="text-3xl font-extrabold sm:text-4xl">
        {isSuper ? "Sent by you and the admins" : "Sent by you"}
      </h2>
      <p className="mt-2 text-lg text-muted-foreground">To write to one billionaire, open them on the Billionaires page.</p>
      {messages.length === 0 ? (
        <p className="mt-6 text-lg">Nothing yet.</p>
      ) : (
        <ul className="mt-6 divide-y border-y">
          {messages.map((message) => (
            <li key={message.id} className="flex flex-wrap items-end justify-between gap-4 py-5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-lg font-bold [overflow-wrap:anywhere]">To {message.to ?? "all billionaires"}</p>
                <p className="text-muted-foreground [overflow-wrap:anywhere]">
                  {isSuper && `${message.from}, `}
                  {formatMoment(message.sent_at)}. {message.everyone ? `Read by ${message.read_by} of ${message.people}.` : message.read_by ? "Read." : "Not read yet."}
                </p>
                <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{message.body}</p>
              </div>
              <Button variant="secondary" aria-label={`Delete the message to ${message.to ?? "all billionaires"}`} onClick={() => setAsking(message)}>
                <Trash2 /> Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={asking !== null}
        destructive
        busy={remove.isPending}
        title="Delete this message?"
        description="It disappears from the Corner for everyone who got it. An email that was sent can't be taken back."
        confirmLabel="Delete"
        onConfirm={() =>
          asking &&
          remove.mutate(asking.id, {
            onSuccess: () => {
              toast.success("The message is deleted.");
              setAsking(null);
            },
          })
        }
        onClose={() => setAsking(null)}
      />
    </section>
  );
};

const FromLeaders = ({ role }: { role: CornerRole | null }) => {
  const { data, isError, refetch } = useCornerMessages();
  const read = data?.received.filter((message) => message.read) ?? [];
  return (
    <CornerFrame title="From your leaders" intro="What your YBFI leaders wrote to you, and to all billionaires." actions={role && <WriteMessage role={role} className="bg-flame text-flame-foreground hover:bg-flame" />}>
      {isError ? (
        <div>
          <p className="text-lg">We could not load the messages.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <p className="text-lg text-muted-foreground">Loading messages...</p>
      ) : (
        <>
          <NewMessages />
          {data.received.length === 0 && <p className="text-2xl font-bold">Nobody has written to you yet.</p>}
          {read.length > 0 && (
            <ul className="divide-y border-y" aria-label="Messages you have read">
              {read.map((message) => (
                <li key={message.id} className="py-5">
                  <p className="text-lg font-bold [overflow-wrap:anywhere]">
                    {message.from}
                    {message.everyone && ", to all billionaires"}
                  </p>
                  <p className="text-muted-foreground">{formatMoment(message.sent_at)}</p>
                  <p className="mt-3 max-w-3xl whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{message.body}</p>
                </li>
              ))}
            </ul>
          )}
          {data.sent && <Sent messages={data.sent} isSuper={role === "super"} />}
        </>
      )}
    </CornerFrame>
  );
};

export default FromLeaders;
