"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { format, subDays } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import Navbar from "@/components/Navbar";
import { Flame } from "@/components/site/Flame";
import { TransitionLink } from "@/components/site/PageTransition";
import { useDailyWalk } from "@/hooks/useDailyWalk";
import { api } from "@/lib/api";
import { type PrayerRequest, unwrap } from "@/lib/community";
import { CONFESS_TIMES, DAILY_STEPS, dayKey, isDayComplete, type DailyProgress, type DailyStep } from "@/lib/dailyWalk";
import { FLAME_PATH } from "@/lib/flame";
import { cn } from "@/lib/utils";

type Scene = DailyStep | "finished";

const scenes: Record<Scene, { name: string; colours: string; button: string }> = {
  read: { name: "Read", colours: "bg-sky text-sky-foreground", button: "bg-brand text-white" },
  confess: { name: "Confess", colours: "bg-brand text-white", button: "bg-flame text-flame-foreground" },
  pray: { name: "Pray", colours: "bg-ink text-white", button: "bg-flame text-flame-foreground" },
  finished: { name: "Finished", colours: "bg-flame text-flame-foreground", button: "bg-brand text-white" },
};

const EASE = [0.76, 0, 0.24, 1] as const;

/** Words that rise one after another. Screen readers get the plain sentence. */
const RisingWords = ({ text, className }: { text: string; className?: string }) => {
  const reducedMotion = useCalmMotion();
  if (reducedMotion) return <p className={className}>{text}</p>;
  return (
    <p className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, index) => (
          <span key={index} className="-mb-[0.18em] inline-block overflow-hidden pb-[0.18em] align-bottom">
            <motion.span
              className="inline-block"
              initial={{ y: "115%" }}
              animate={{ y: 0 }}
              transition={{ duration: 0.75, delay: 0.35 + Math.min(index * 0.035, 1.2), ease: [0.16, 1, 0.3, 1] }}
            >
              {word}
            </motion.span>
            {"\u00a0"}
          </span>
        ))}
      </span>
    </p>
  );
};

interface DailyWalkProps {
  serverDay: string;
  progress: DailyProgress;
  prayer: PrayerRequest | null;
}

const DailyWalk = ({ serverDay, progress: initialProgress, prayer }: DailyWalkProps) => {
  const { today, devotional, progress, doneSteps, streak, completeStep } = useDailyWalk(initialProgress, serverDay);
  const reducedMotion = useCalmMotion();
  const nextScene: Scene = DAILY_STEPS.find((step) => !doneSteps.includes(step)) ?? "finished";
  const [scene, setScene] = useState<Scene>(nextScene);
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const { colours, button } = scenes[scene];

  // A new day starts again from its first unfinished step.
  const todayKey = dayKey(today);
  const shownDay = useRef(todayKey);
  useEffect(() => {
    if (shownDay.current === todayKey) return;
    shownDay.current = todayKey;
    setScene(nextScene);
  }, [todayKey, nextScene]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [scene]);

  // How many times today's confession has been said aloud. It is done on the third.
  const [said, setSaid] = useState(0);
  const sayIt = () => {
    if (said + 1 >= CONFESS_TIMES) return finish("confess");
    setSaid(said + 1);
  };

  const finish = async (step: DailyStep) => {
    setSaving(true);
    try {
      if (step === "pray" && prayer && !doneSteps.includes("pray")) {
        await unwrap(api.post(`prayer_requests/${prayer.id}/pray`));
      }
      await completeStep(step);
      const done = [...doneSteps, step];
      setScene(DAILY_STEPS.find((item) => !done.includes(item)) ?? "finished");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We could not save that. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const share = () => {
    const text = encodeURIComponent(
      `*${devotional.title}*\n\n"${devotional.verse}"\n${devotional.reference} (KJV)\n\nMy confession today: ${devotional.confession}\n\nWalk with us daily: ${window.location.origin}/daily`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener");
  };

  const action = (label: string, onClick: () => void) => (
    <button
      type="button"
      disabled={saving}
      onClick={onClick}
      className={cn(
        "rounded-full px-8 py-4 text-lg font-bold transition-transform duration-300 hover:scale-105 disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current",
        button
      )}
    >
      {saving ? "Saving..." : label}
    </button>
  );

  const heading = (children: ReactNode, className?: string) => (
    <h1 ref={headingRef} tabIndex={-1} className={cn("focus:outline-none", className)}>
      {children}
    </h1>
  );

  const week = Array.from({ length: 7 }, (_, index) => subDays(today, 6 - index));

  return (
    <>
      <Navbar />
      <main className="relative grid overflow-hidden bg-foreground [grid-template-areas:'scene']">
        <AnimatePresence initial={false}>
          <motion.section
            key={scene}
            className={cn("flex min-h-[calc(100svh-4rem)] flex-col px-5 pb-28 pt-6 [grid-area:scene] sm:px-8 lg:pb-10", colours)}
            initial={reducedMotion ? { opacity: 0 } : { y: "100%", borderRadius: "50% 50% 0 0" }}
            animate={reducedMotion ? { opacity: 1 } : { y: 0, borderRadius: "0% 0% 0 0" }}
            exit={reducedMotion ? { opacity: 0 } : { y: "-25%", scale: 0.94 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.85, ease: EASE }}
          >
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
              <nav aria-label="Today's steps" className="flex items-center justify-between gap-4">
                <ol className="flex gap-1 sm:gap-2">
                  {DAILY_STEPS.map((step) => {
                    const done = doneSteps.includes(step);
                    const available = done || step === nextScene;
                    return (
                      <li key={step}>
                        <button
                          type="button"
                          disabled={!available || saving}
                          aria-current={scene === step ? "step" : undefined}
                          onClick={() => setScene(step)}
                          className="flex items-center gap-1.5 rounded-full px-3 py-2 font-semibold underline-offset-8 disabled:opacity-60 aria-[current=step]:underline aria-[current=step]:decoration-4 sm:px-4"
                        >
                          {done && <Check className="h-4 w-4" aria-label="Done:" />}
                          {scenes[step].name}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <p className="hidden font-medium sm:block">{format(today, "EEEE, d MMMM")}</p>
              </nav>

              <div className="flex flex-1 flex-col justify-center gap-8 py-10">
                {scene === "read" && (
                  <>
                    {heading(
                      <>
                        <span className="mb-2 mr-3 block w-fit rounded-full bg-brand px-4 py-1 text-base text-white sm:mb-0 sm:inline-block">{devotional.theme}</span>
                        {devotional.title}
                      </>,
                      "text-xl font-bold sm:text-2xl"
                    )}
                    <RisingWords
                      text={`“${devotional.verse}”`}
                      className="max-w-6xl text-[clamp(1.75rem,4.6vw,4.4rem)] font-bold leading-[1.08] tracking-tight"
                    />
                    <p className="text-lg font-semibold">{devotional.reference} (KJV)</p>
                    <div className="grid max-w-5xl gap-6 text-lg leading-relaxed md:grid-cols-2 md:gap-12">
                      <p>{devotional.reflection}</p>
                      <p className="border-t-4 border-current pt-4 md:border-l-4 md:border-t-0 md:pl-6 md:pt-0">
                        <strong className="block">Do this today</strong>
                        {devotional.action}
                      </p>
                    </div>
                    <div>{action("I have read it", () => finish("read"))}</div>
                  </>
                )}

                {scene === "confess" && (
                  <>
                    {heading(`Say this aloud ${CONFESS_TIMES} times`, "text-xl font-bold text-flame sm:text-2xl")}
                    <RisingWords
                      text={devotional.confession}
                      className="max-w-6xl text-[clamp(2.4rem,7.4vw,7rem)] font-extrabold leading-[1] tracking-[-0.035em] [font-stretch:115%]"
                    />
                    <div>
                      {action(`I have said it (${said + 1} of ${CONFESS_TIMES})`, sayIt)}
                    </div>
                  </>
                )}

                {scene === "pray" && (
                  <>
                    {heading(
                      prayer
                        ? prayer.name
                          ? `Pray for ${prayer.name}`
                          : "Pray for someone in the family"
                        : "Pray for someone you know",
                      "text-xl font-bold text-flame sm:text-2xl"
                    )}
                    <p className="max-h-[50svh] max-w-5xl overflow-y-auto whitespace-pre-line text-[clamp(1.5rem,3.4vw,3.2rem)] font-bold leading-[1.15] tracking-tight [overflow-wrap:anywhere]">
                      {prayer?.prayer ??
                        "Think of a friend, a family member or a leader who needs strength today. Bring them to God by name."}
                    </p>
                    <div>{action("I have prayed", () => finish("pray"))}</div>
                  </>
                )}

                {scene === "finished" && (
                  <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
                    <div>
                      {heading(
                        <>
                          <motion.span
                            className="type-massive block text-[clamp(9rem,34vw,26rem)] tabular-nums"
                            initial={reducedMotion ? false : { fontStretch: "62%", scale: 0.6, originX: 0 }}
                            animate={{ fontStretch: "125%", scale: 1 }}
                            transition={{ duration: 1.2, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          >
                            {streak}
                          </motion.span>
                          <span className="mt-2 block text-3xl font-bold sm:text-5xl">
                            {streak === 1 ? "day. Your flame is lit." : "days in a row. Keep it burning."}
                          </span>
                        </>
                      )}
                      <div className="mt-8 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={share}
                          className={cn("inline-flex items-center gap-2 rounded-full px-8 py-4 text-lg font-bold transition-transform duration-300 hover:scale-105", button)}
                        >
                          <Share2 className="h-5 w-5" />
                          Share today's word
                        </button>
                        <TransitionLink
                          href="/prayer-requests"
                          label="Prayer"
                          className="px-2 py-3 text-lg font-bold underline decoration-2 underline-offset-8"
                        >
                          Pray for more people
                        </TransitionLink>
                      </div>
                    </div>

                    <ol className="flex justify-between gap-2 md:flex-col md:gap-3" aria-label="Your last seven days">
                      {week.map((day) => {
                        const complete = isDayComplete(progress, day);
                        return (
                          <li key={dayKey(day)} className="flex flex-col items-center gap-1 md:flex-row md:gap-4">
                            <svg viewBox="-4 -4 108 178" className="h-12 md:h-14" aria-hidden="true">
                              <path
                                d={FLAME_PATH}
                                fill={complete ? "hsl(234 86% 45%)" : "none"}
                                stroke="hsl(234 86% 45%)"
                                strokeWidth={6}
                              />
                            </svg>
                            <span className="text-sm font-semibold">
                              {format(day, "EEE")}
                              <span className="sr-only">: {complete ? "finished" : "not finished"}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </motion.section>
        </AnimatePresence>
      </main>
    </>
  );
};

export default DailyWalk;
