"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { ListChecks } from "lucide-react";
import { toast } from "sonner";
import { count, NameHint, Panel, Progress, total } from "@/components/outreach/parts";
import { type Audience, PeoplePicker } from "@/components/outreach/PeoplePicker";
import { useOutreach } from "@/components/outreach/useOutreach";
import { WhatsAppQueue } from "@/components/outreach/WhatsAppQueue";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { type Mailing, MAX_BODY, MAX_PEOPLE, whatsappText } from "@/lib/outreach";

export const WhatsAppTool = () => {
  const { data, isPending, put } = useOutreach();
  const [audience, setAudience] = useState<Audience>({ people: [], label: "" });
  const [body, setBody] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => unwrap(api.post<Mailing>("mailings", { channel: "whatsapp", body, audience: audience.label, people: audience.people })),
    onSuccess: (mailing) => {
      put(mailing);
      setBody("");
      setOpenId(mailing.id);
    },
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (audience.people.length > MAX_PEOPLE) toast.error(`Please send to at most ${MAX_PEOPLE} people at a time.`);
    else create.mutate();
  };

  const lists = data?.mailings.filter((mailing) => mailing.channel === "whatsapp") ?? [];
  const open = lists.find((mailing) => mailing.id === openId);
  if (open) return <WhatsAppQueue mailing={open} onClose={() => setOpenId(null)} />;

  return (
    <div className="space-y-10">
      <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Who gets it">
          <PeoplePicker channel="whatsapp" onChange={setAudience} />
        </Panel>
        <div className="space-y-6 lg:sticky lg:top-24">
          <Panel title="What it says">
            <div className="space-y-2">
              <Label htmlFor="whatsapp-body">Message</Label>
              <Textarea id="whatsapp-body" required rows={7} maxLength={MAX_BODY.whatsapp} placeholder={"Hello {name},"} value={body} onChange={(event) => setBody(event.target.value)} />
              <NameHint />
            </div>
            {body.trim() && (
              <p aria-label="Preview" className="mt-6 whitespace-pre-wrap rounded-3xl rounded-tl-md bg-[#d9fdd3] p-5 text-[#111b21] [overflow-wrap:anywhere]">
                {whatsappText(body, audience.people[0]?.name)}
              </p>
            )}
          </Panel>
          <p>
            Each chat opens in your own WhatsApp with the message written, and you press send. WhatsApp can block numbers that people report, so write to people who know the ministry.
          </p>
          <Button type="submit" size="lg" disabled={!audience.people.length || !body.trim() || create.isPending}>
            <ListChecks /> {create.isPending ? "Preparing..." : audience.people.length ? `Prepare ${audience.people.length.toLocaleString("en-GB")} ${audience.people.length === 1 ? "message" : "messages"}` : "Prepare messages"}
          </Button>
        </div>
      </form>

      <section>
        <h2 className="text-3xl font-extrabold leading-tight">Your lists</h2>
        {isPending ? (
          <p className="py-8 text-lg text-muted-foreground">Loading...</p>
        ) : lists.length === 0 ? (
          <p className="py-8 text-lg text-muted-foreground">No messages prepared yet.</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {lists.map((mailing) => (
              <li key={mailing.id} className="flex flex-col gap-4 rounded-3xl bg-card p-6">
                <div>
                  <h3 className="line-clamp-2 text-xl font-bold leading-tight [overflow-wrap:anywhere]">{mailing.body}</h3>
                  <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {format(new Date(mailing.created_at), "d MMM yyyy, h:mm a")} by {mailing.created_by}, to {mailing.audience}
                  </p>
                </div>
                <Progress mailing={mailing} />
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                  <p>
                    <strong>{count(mailing, "sent")} of {total(mailing)} sent</strong>
                  </p>
                  <Button size="sm" variant={count(mailing, "waiting") ? "default" : "secondary"} onClick={() => setOpenId(mailing.id)}>
                    {count(mailing, "waiting") ? "Carry on" : "Open"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
