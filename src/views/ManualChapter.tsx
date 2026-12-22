"use client";

import { type FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Headphones } from "lucide-react";
import { toast } from "sonner";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { REPORT_LIMITS, type Chapter } from "@/lib/manual";
import { clock } from "@/lib/teachings";

const MANUAL = "/billionaires-corner/manual";

const ReportForm = ({ chapter }: { chapter: Chapter }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [learned, setLearned] = useState(chapter.report?.learned ?? "");
  const [action, setAction] = useState(chapter.report?.action ?? "");
  const save = useMutation({
    mutationFn: () => unwrap(api.put(`manual/${chapter.id}/report`, { learned, action })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["manual"] });
      toast.success(chapter.reported ? "Your report is changed." : "Your report is saved. The next chapter is open.");
      if (!chapter.reported) router.push(MANUAL);
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const question = (label: string, value: string, onChange: (value: string) => void) => (
    <label className="block text-lg font-bold">
      {label}
      <Textarea required minLength={REPORT_LIMITS.least} maxLength={REPORT_LIMITS.most} rows={6} className="mt-3 bg-background text-base font-normal text-foreground md:text-base" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
  return (
    <form onSubmit={submit} className="mt-16 space-y-6 rounded-[2rem] bg-sky p-6 text-sky-foreground sm:p-10">
      <div>
        <h2 className="text-3xl font-extrabold sm:text-4xl">My report</h2>
        <p className="mt-2 text-lg">{chapter.reported ? "You can add to it at any time." : "Write it in your own words. It opens the next chapter."} Your YBFI leaders read it.</p>
      </div>
      {question("What did this teaching show you?", learned, setLearned)}
      {question("What will you do about it, and by when?", action, setAction)}
      <Button type="submit" size="lg" disabled={save.isPending}>
        {save.isPending ? "Saving..." : chapter.reported ? "Save my changes" : "Hand in my report"}
      </Button>
    </form>
  );
};

const ManualChapter = ({ chapter }: { chapter: Chapter }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const playFrom = (at: number) => {
    if (!audio.current) return;
    audio.current.currentTime = at;
    audio.current.play().catch(() => toast.error("The recording could not be played. Check your internet connection."));
  };
  return (
    <CornerFrame title={`Chapter ${chapter.number}`} intro={chapter.speaker ? `${chapter.title}, by ${chapter.speaker}` : chapter.title}>
      <div className="mx-auto max-w-3xl">
        <TransitionLink href={MANUAL} label="Learning manual" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" /> All chapters
        </TransitionLink>
        <h2 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight [overflow-wrap:anywhere] sm:text-6xl">{chapter.title}</h2>
        {chapter.intro && <p className="mt-6 whitespace-pre-wrap text-xl leading-relaxed [overflow-wrap:anywhere]">{chapter.intro}</p>}

        {chapter.audio_url && (
          <div className="sticky top-[4.5rem] z-20 -mx-2 mt-8 rounded-3xl bg-ink p-3 text-white">
            <audio ref={audio} controls preload="metadata" src={chapter.audio_url} aria-label={`Recording of ${chapter.title}`} className="w-full" />
          </div>
        )}
        {chapter.audio_link && (
          <p className="mt-4">
            {chapter.audio_link.startsWith("/") ? (
              <TransitionLink href={chapter.audio_link} label="Messages" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
                <Headphones className="h-5 w-5" aria-hidden="true" /> Open the recording in Messages
              </TransitionLink>
            ) : (
              <a href={chapter.audio_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
                <Headphones className="h-5 w-5" aria-hidden="true" /> Listen to the recording
              </a>
            )}
          </p>
        )}

        <div className="mt-8 space-y-7">
          {chapter.paragraphs.map(({ at, text }, index) => (
            <div key={index}>
              {at !== null && chapter.audio_url && (
                <button
                  type="button"
                  onClick={() => playFrom(at)}
                  aria-label={`Listen from ${clock(at)}`}
                  className="mb-1 min-h-8 rounded-full bg-secondary px-3 text-sm font-bold tabular-nums text-secondary-foreground transition-colors duration-300 hover:bg-flame hover:text-flame-foreground focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {clock(at)}
                </button>
              )}
              <p className="text-lg leading-[1.75] [overflow-wrap:anywhere] sm:text-xl sm:leading-[1.75]">{text}</p>
            </div>
          ))}
        </div>
        <ReportForm chapter={chapter} />
      </div>
    </CornerFrame>
  );
};

export default ManualChapter;
