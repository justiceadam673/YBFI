"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { MailCheck, RotateCcw, Send, Square } from "lucide-react";
import { toast } from "sonner";
import { count, NameHint, Panel, Progress } from "@/components/outreach/parts";
import { type Audience, PeoplePicker } from "@/components/outreach/PeoplePicker";
import { useOutreach } from "@/components/outreach/useOutreach";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { type Allowance, type Mailing, MAX_BODY, MAX_PEOPLE, MAX_SUBJECT, personalise } from "@/lib/outreach";

const emails = (number: number) => (number === 1 ? "1 email" : `${number.toLocaleString("en-GB")} emails`);

export const EmailTool = () => {
  const { data, isPending, isError, put, reload } = useOutreach();
  const [audience, setAudience] = useState<Audience>({ people: [], label: "" });
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  // Changing the key empties the picker after a send.
  const [round, setRound] = useState(0);
  const running = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const allowance = data?.allowance;
  const sample = audience.people[0]?.name;

  /** Asks the server for one short round after another until everything has gone or today's allowance is used. */
  const run = useCallback(async (start: Mailing) => {
    if (running.current) return;
    running.current = true;
    setSending(start.id);
    let mailing = start;
    let left = 1;
    while (open.current && left > 0 && count(mailing, "waiting") > 0) {
      const { data, error } = await api.post<{ mailing: Mailing; allowance: Allowance }>(`mailings/${start.id}/send`);
      if (error) {
        toast.error(error.message);
        break;
      }
      mailing = data.mailing;
      left = data.allowance.left;
      put(mailing, data.allowance);
    }
    running.current = false;
    if (!open.current) return;
    setSending(null);
    if (!count(mailing, "waiting")) toast.success("Everyone's email has been sent.");
    await reload();
  }, [put, reload]);

  const create = useMutation({
    mutationFn: () => unwrap(api.post<Mailing>("mailings", { channel: "email", subject, body, audience: audience.label, people: audience.people })),
    onSuccess: (mailing) => {
      setAsking(false);
      setSubject("");
      setBody("");
      setRound((current) => current + 1);
      put(mailing);
      void run(mailing);
    },
    onError: (error) => {
      setAsking(false);
      toast.error(error.message);
    },
  });

  const test = useMutation({
    mutationFn: () => unwrap(api.post<{ to: string }>("mailings/test", { subject, body })),
    onSuccess: ({ to }) => {
      toast.success(`Test sent to ${to}.`);
      return reload();
    },
    onError: (error) => toast.error(error.message),
  });

  const change = useMutation({
    mutationFn: ({ mailing, action }: { mailing: Mailing; action: "stop" | "retry" }) => unwrap(api.patch<Mailing>(`mailings/${mailing.id}`, { action })),
    onSuccess: (mailing, { action }) => {
      put(mailing);
      if (action === "retry") void run(mailing);
    },
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (audience.people.length > MAX_PEOPLE) toast.error(`Please send to at most ${MAX_PEOPLE} people at a time.`);
    else setAsking(true);
  };

  const today = Math.min(audience.people.length, allowance?.left ?? 0);
  const later = audience.people.length - today;
  const written = Boolean(subject.trim() && body.trim());
  const past = data?.mailings.filter((mailing) => mailing.channel === "email") ?? [];

  return (
    <div className="space-y-10">
      <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel title="Who gets it">
            <PeoplePicker key={round} channel="email" onChange={setAudience} />
          </Panel>
          <Panel title="What it says">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email-subject">Subject</Label>
                <Input id="email-subject" required maxLength={MAX_SUBJECT} value={subject} onChange={(event) => setSubject(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-body">Message</Label>
                <Textarea id="email-body" required rows={10} maxLength={MAX_BODY.email} placeholder={"Hello {name},"} value={body} onChange={(event) => setBody(event.target.value)} />
                <NameHint />
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24">
          <section aria-label="Preview" className="overflow-hidden rounded-3xl bg-white text-[#475569]">
            <div className="bg-[#0f172a] px-8 py-7">
              <p className="text-xs font-bold tracking-[3px] text-[#fcd34d]">YBFI</p>
              <p className="mt-2 text-2xl font-bold leading-tight text-white [overflow-wrap:anywhere]">{personalise(subject, sample) || "Your subject"}</p>
            </div>
            <p className="max-h-[26rem] min-h-40 overflow-y-auto whitespace-pre-wrap p-8 [overflow-wrap:anywhere]">{personalise(body, sample) || "Your message shows here as you write it."}</p>
            <p className="bg-[#f8fafc] px-8 py-5 text-center text-xs text-[#64748b]">
              Young Builders Foundation International
              <br />
              Don't want these emails? <span className="underline">Stop them here</span>.
            </p>
          </section>
          {allowance && !allowance.configured && <p className="font-semibold text-destructive">Email is not set up on the site yet, so nothing can be sent.</p>}
          {allowance?.configured && (
            <p>
              {allowance.paused_until
                ? `Gmail has asked us to wait until about ${format(new Date(allowance.paused_until), "h:mm a, d MMM")}. You can still send now, and the emails will go after that.`
                : `${emails(allowance.left)} can still go in the next 24 hours. Gmail limits how many we may send, so the rest of a longer list goes by itself over the next days.`}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={!allowance?.configured || !audience.people.length || !written || sending !== null || create.isPending}>
              <Send /> {audience.people.length ? `Send ${emails(audience.people.length)}` : "Send"}
            </Button>
            <Button type="button" size="lg" variant="secondary" disabled={!allowance?.configured || !written || test.isPending} onClick={() => test.mutate()}>
              <MailCheck /> {test.isPending ? "Sending..." : "Send me a test"}
            </Button>
          </div>
        </div>
      </form>

      <section>
        <h2 className="text-3xl font-extrabold leading-tight">Sent emails</h2>
        {isPending ? (
          <p className="py-8 text-lg text-muted-foreground">Loading...</p>
        ) : isError ? (
          <p className="py-8 text-lg">We could not load these. <button type="button" className="font-semibold text-primary underline underline-offset-4" onClick={() => reload()}>Try again</button></p>
        ) : past.length === 0 ? (
          <p className="py-8 text-lg text-muted-foreground">Nothing has been sent yet.</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {past.map((mailing) => {
              const waiting = count(mailing, "waiting", "sending");
              const failed = count(mailing, "failed");
              const others = [
                failed && `${failed} not delivered`,
                count(mailing, "opted_out") && `${count(mailing, "opted_out")} opted out`,
                count(mailing, "stopped") && `${count(mailing, "stopped")} stopped`,
              ].filter(Boolean).join(", ");
              return (
                <li key={mailing.id} className="flex flex-col gap-4 rounded-3xl bg-card p-6">
                  <div>
                    <h3 className="text-xl font-bold leading-tight [overflow-wrap:anywhere]">{mailing.subject}</h3>
                    <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {format(new Date(mailing.created_at), "d MMM yyyy, h:mm a")} by {mailing.created_by}, to {mailing.audience}
                    </p>
                  </div>
                  <Progress mailing={mailing} />
                  <p aria-live="polite">
                    <strong>{count(mailing, "sent")} sent</strong>
                    {waiting > 0 && `, ${waiting} waiting`}
                    {others && `, ${others}`}
                  </p>
                  {sending === mailing.id ? (
                    <p className="font-semibold">Sending now. If you close this page, the rest still go by themselves within a day.</p>
                  ) : (
                    waiting > 0 && !allowance?.left && <p>Today's emails are used up. The rest go by themselves when Gmail allows more.</p>
                  )}
                  {(waiting > 0 || failed > 0) && (
                    <div className="mt-auto flex flex-wrap gap-2">
                      {waiting > 0 && sending === null && Boolean(allowance?.left) && <Button size="sm" onClick={() => run(mailing)}><Send /> Carry on sending</Button>}
                      {waiting > 0 && <Button size="sm" variant="secondary" disabled={change.isPending} onClick={() => change.mutate({ mailing, action: "stop" })}><Square /> Stop the rest</Button>}
                      {failed > 0 && sending === null && <Button size="sm" variant="secondary" disabled={change.isPending} onClick={() => change.mutate({ mailing, action: "retry" })}><RotateCcw /> Try the failed ones again</Button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={asking}
        busy={create.isPending}
        title={`Send ${emails(audience.people.length)}?`}
        description={`"${subject.trim()}" goes to ${audience.label}. ${later > 0 ? `${today} can go now and ${later} over the next days. ` : ""}An email can't be taken back once it has gone.`}
        confirmLabel={`Send ${emails(audience.people.length)}`}
        onConfirm={() => create.mutate()}
        onClose={() => setAsking(false)}
      />
    </div>
  );
};
