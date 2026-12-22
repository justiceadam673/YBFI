"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { Flame } from "@/components/site/Flame";
import { PageHeading } from "@/components/site/PageHeading";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { LIMITS, type PrayerRequest, unwrap } from "@/lib/community";
import { cn } from "@/lib/utils";

const QUERY_KEY = ["prayer-requests"];
const ago = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true });
const showError = (error: Error) => toast.error(error.message);

type Panel = "encourage" | "answered" | null;

const PrayerItem = ({ item }: { item: PrayerRequest }) => {
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const [panel, setPanel] = useState<Panel>(null);
  const [text, setText] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const pray = useMutation({
    mutationFn: () => unwrap(api.post(`prayer_requests/${item.id}/pray`)),
    onSuccess: refresh,
    onError: showError,
  });

  const send = useMutation({
    mutationFn: () =>
      panel === "answered"
        ? unwrap(api.post(`prayer_requests/${item.id}/answered`, { note: text }))
        : unwrap(api.post(`prayer_requests/${item.id}/encouragements`, { text })),
    onSuccess: () => {
      toast.success(panel === "answered" ? "Praise God! We have moved it to Answered." : "Your encouragement is posted.");
      setPanel(null);
      setText("");
      refresh();
    },
    onError: showError,
  });

  const open = (next: Panel) => {
    setText("");
    setPanel(panel === next ? null : next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate();
  };

  const prayed = item.prayed_by_me || pray.isPending;
  const answered = item.status === "answered";
  const fieldId = `${item.id}-${panel}`;

  return (
    <motion.li
      layout={reducedMotion ? false : "position"}
      initial={reducedMotion ? false : { y: 100, opacity: 0 }}
      whileInView={{ y: 0, opacity: 1 }}
      exit={{ opacity: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="grid gap-6 py-10 md:grid-cols-[1fr_auto] md:gap-14"
    >
      <div className="min-w-0">
        <p className="font-semibold">
          {item.name ?? "Someone in the family"}
          <span className="ml-3 font-normal text-muted-foreground">{ago(item.created_at)}</span>
        </p>
        <p className="mt-3 max-w-4xl whitespace-pre-line text-xl font-medium leading-snug [overflow-wrap:anywhere] sm:text-2xl lg:text-3xl">
          {item.prayer}
        </p>

        {answered && (
          <div className="mt-5 max-w-3xl rounded-2xl bg-flame p-5 text-flame-foreground">
            <p className="font-bold">God answered{item.answered_at ? ` ${ago(item.answered_at)}` : ""}</p>
            {item.answer_note && <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{item.answer_note}</p>}
          </div>
        )}

        {item.encouragements.length > 0 && (
          <ul className="mt-6 max-w-3xl space-y-3 border-l-4 border-primary pl-5">
            {item.encouragements.map((note) => (
              <li key={note.id} className="flex items-start justify-between gap-3 [overflow-wrap:anywhere]">
                <span className="min-w-0">
                  <strong>{note.name}</strong> {note.text}
                </span>
                {note.can_remove && (
                  <RemoveButton
                    path={`prayer_requests/${item.id}/encouragements/${note.id}`}
                    what="encouragement"
                    queryKey={QUERY_KEY}
                    className="-my-2 shrink-0"
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
          <button
            type="button"
            aria-expanded={panel === "encourage"}
            onClick={() => open("encourage")}
            className="py-2 font-semibold text-primary underline-offset-4 hover:underline"
          >
            Encourage
          </button>
          {item.is_mine && !answered && (
            <button
              type="button"
              aria-expanded={panel === "answered"}
              onClick={() => open("answered")}
              className="py-2 font-semibold text-primary underline-offset-4 hover:underline"
            >
              Mark as answered
            </button>
          )}
          {item.can_remove && (
            <RemoveButton
              path={`prayer_requests/${item.id}`}
              what="prayer request"
              description="Its encouragements go too. You can't undo this."
              queryKey={QUERY_KEY}
            />
          )}
        </div>

        <AnimatePresence mode="wait">
          {panel && (
            <motion.form
              key={panel}
              onSubmit={handleSubmit}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.35 }}
              className="-mx-1 max-w-3xl overflow-hidden px-1"
            >
              <Label htmlFor={fieldId} className="mt-3 block">
                {panel === "answered" ? "Tell us what God did (optional)" : "Your encouragement"}
              </Label>
              <Textarea
                id={fieldId}
                className="mt-2"
                rows={3}
                required={panel === "encourage"}
                maxLength={panel === "answered" ? LIMITS.answer : LIMITS.encouragement}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <Button type="submit" className="mb-1 mt-3" disabled={send.isPending}>
                {send.isPending ? "Saving..." : panel === "answered" ? "Mark as answered" : "Post encouragement"}
              </Button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-4 self-start md:w-32 md:flex-col md:text-center">
        <button
          type="button"
          disabled={prayed}
          onClick={() => pray.mutate()}
          aria-label={prayed ? "You prayed for this" : "I prayed for this"}
          className="group flex items-center gap-3 rounded-2xl text-primary focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary md:flex-col"
        >
          <Flame fill={prayed ? 1 : 0} className="h-20 transition-transform duration-500 group-enabled:group-hover:scale-110 md:h-28" />
          <span className="font-bold">{prayed ? "You prayed" : "I prayed"}</span>
        </button>
        <p className="text-muted-foreground">
          {item.prayer_count} {item.prayer_count === 1 ? "person" : "people"} prayed
        </p>
      </div>
    </motion.li>
  );
};

const AskForPrayer = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [prayer, setPrayer] = useState("");
  const [anonymous, setAnonymous] = useState(false);

  const submit = useMutation({
    mutationFn: () => unwrap(api.post("prayer_requests", { prayer, is_anonymous: anonymous })),
    onSuccess: () => {
      toast.success("Your prayer request is posted. The family can now pray with you.");
      setOpen(false);
      setPrayer("");
      setAnonymous(false);
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: showError,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-full bg-flame px-8 py-4 text-lg font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Ask for prayer
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-2xl">Ask for prayer</DialogTitle>
          <DialogDescription>Every member of YBFI can read this.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="prayer-text">What should we pray for?</Label>
            <Textarea
              id="prayer-text"
              required
              rows={6}
              maxLength={LIMITS.prayer}
              value={prayer}
              onChange={(event) => setPrayer(event.target.value)}
            />
          </div>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="h-5 w-5 accent-[hsl(var(--primary))]"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
            />
            Hide my name
          </label>
          <Button type="submit" size="lg" className="w-full" disabled={submit.isPending}>
            {submit.isPending ? "Posting..." : "Post prayer request"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const PrayerRequests = () => {
  const [tab, setTab] = useState<PrayerRequest["status"]>("open");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<PrayerRequest[]>("prayer_requests")),
  });
  const shown = (data ?? []).filter((item) => item.status === tab);

  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <PageHeading title="Prayer" intro="Pray for one another, and celebrate when God answers." className="bg-brand text-white">
          <AskForPrayer />
        </PageHeading>

        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <div className="flex gap-2" role="group" aria-label="Show">
            {(["open", "answered"] as const).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={tab === status}
                onClick={() => setTab(status)}
                className={cn("relative rounded-full px-5 py-2.5 font-semibold", tab === status && "text-primary-foreground")}
              >
                {tab === status && (
                  <motion.span layoutId="prayer-tab" className="absolute inset-0 rounded-full bg-primary" />
                )}
                <span className="relative">{status === "open" ? "Needs prayer" : "Answered"}</span>
              </button>
            ))}
          </div>

          {isPending ? (
            <p className="py-20 text-lg text-muted-foreground">Loading prayer requests...</p>
          ) : isError ? (
            <div className="py-20">
              <p className="text-lg">We could not load the prayer requests.</p>
              <Button className="mt-4" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          ) : shown.length === 0 ? (
            <p className="max-w-lg py-20 text-2xl font-bold leading-snug">
              {tab === "open"
                ? "Nobody is waiting for prayer right now. If you need prayer, ask the family."
                : "No answered prayers yet. When God answers yours, mark it here so that others can rejoice with you."}
            </p>
          ) : (
            <ul className="divide-y">
              <AnimatePresence mode="popLayout">
                {shown.map((item) => (
                  <PrayerItem key={item.id} item={item} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default PrayerRequests;
