"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageCircle, Undo2 } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Progress } from "@/components/outreach/parts";
import { OPT_OUTS_KEY, useOutreach } from "@/components/outreach/useOutreach";
import { Button } from "@/components/ui/button";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { showAddress } from "@/lib/contacts";
import { type Mailing, type MailingPerson, type PersonStatus, whatsappLink, whatsappText } from "@/lib/outreach";

const STATUS: Record<PersonStatus, string> = {
  waiting: "Waiting", sending: "Waiting", sent: "Sent", failed: "Not on WhatsApp", opted_out: "Opted out", stopped: "Stopped",
};

/** Works through one list: the next person is always on top, ready to open in WhatsApp. */
export const WhatsAppQueue = ({ mailing, onClose }: { mailing: Mailing; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const { put } = useOutreach();
  const top = useRef<HTMLDivElement>(null);
  // The form this replaces is longer, so the page would otherwise stay scrolled past the first person.
  useEffect(() => top.current?.scrollIntoView(), []);
  const queryKey = ["mailing-people", mailing.id];
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => unwrap(api.get<MailingPerson[]>(`mailings/${mailing.id}/people`)),
  });

  const show = (people: MailingPerson[]) => {
    queryClient.setQueryData(queryKey, people);
    const counts: Mailing["counts"] = {};
    for (const person of people) counts[person.status] = (counts[person.status] ?? 0) + 1;
    put({ ...mailing, counts });
  };

  const mark = useMutation({
    mutationFn: ({ person, status }: { person: MailingPerson; status: PersonStatus }) =>
      unwrap(api.patch(`mailings/${mailing.id}/people/${person.id}`, { status })),
    onMutate: ({ person, status }) =>
      show((queryClient.getQueryData<MailingPerson[]>(queryKey) ?? []).map((item) => (item.id === person.id ? { ...item, status } : item))),
    onSuccess: (_, { status }) => (status === "opted_out" ? queryClient.invalidateQueries({ queryKey: OPT_OUTS_KEY }) : undefined),
    onError: (error) => {
      toast.error(error.message);
      return refetch();
    },
  });

  const next = data.find((person) => person.status === "waiting");
  const done = data.filter((person) => person.status !== "waiting");
  const sent = data.filter((person) => person.status === "sent").length;

  return (
    <div ref={top} className="scroll-mt-24 space-y-8">
      <Button variant="secondary" onClick={onClose}><ArrowLeft /> All lists</Button>
      {isPending ? (
        <p className="py-10 text-lg text-muted-foreground">Loading the list...</p>
      ) : isError ? (
        <p className="py-10 text-lg">We could not load this list. <button type="button" className="font-semibold text-primary underline underline-offset-4" onClick={() => refetch()}>Try again</button></p>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <p className="text-xl font-bold" aria-live="polite">{sent} of {data.length} sent</p>
            <Progress mailing={mailing} />
            {next ? (
              <motion.section
                key={next.id}
                aria-label="Next person"
                initial={reducedMotion ? false : { opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5 rounded-3xl bg-brand p-6 text-white sm:p-8"
              >
                <div>
                  <h2 className="text-3xl font-extrabold leading-tight [overflow-wrap:anywhere]">{next.name ?? showAddress("whatsapp", next.to)}</h2>
                  {next.name && <p className="mt-1 text-lg">{showAddress("whatsapp", next.to)}</p>}
                </div>
                <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-3xl rounded-tl-md bg-[#d9fdd3] p-5 text-[#111b21] [overflow-wrap:anywhere]">{whatsappText(mailing.body, next.name)}</p>
                <Button asChild size="lg" className="w-full bg-flame text-flame-foreground hover:bg-flame/85">
                  <a
                    href={whatsappLink(next.to, whatsappText(mailing.body, next.name))}
                    target="_blank"
                    rel="noopener noreferrer"
                    // Waits for the browser to follow the link before the next person takes its place.
                    onClick={() => setTimeout(() => mark.mutate({ person: next, status: "sent" }))}
                  >
                    <MessageCircle /> Open WhatsApp
                  </a>
                </Button>
                <div className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
                  <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => mark.mutate({ person: next, status: "failed" })}>Not on WhatsApp</button>
                  <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => mark.mutate({ person: next, status: "opted_out" })}>Never message this person</button>
                </div>
              </motion.section>
            ) : (
              <p className="rounded-3xl bg-brand p-8 text-3xl font-extrabold text-white">You have been through the whole list.</p>
            )}
            <p className="text-muted-foreground">Press send in WhatsApp, then come back here for the next person.</p>
          </div>

          <section>
            <h2 className="text-2xl font-extrabold">Done</h2>
            {done.length === 0 && <p className="py-4 text-muted-foreground">People you have messaged show here.</p>}
            <ul className="mt-2 max-h-[70vh] divide-y overflow-y-auto">
              {done.map((person) => (
                <li key={person.id} className="flex flex-wrap items-center gap-x-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{person.name ?? showAddress("whatsapp", person.to)}</span>
                    <span className="block text-sm text-muted-foreground">{STATUS[person.status]}</span>
                  </span>
                  {person.status !== "opted_out" && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => mark.mutate({ person, status: "waiting" })}><Undo2 /> Not sent</Button>
                      <Button size="sm" variant="ghost" onClick={() => mark.mutate({ person, status: "opted_out" })}>Opt out</Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
