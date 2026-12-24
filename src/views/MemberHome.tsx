"use client";

import { type ReactNode, useEffect, useState } from "react";
import { format } from "date-fns";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { formatMoment } from "@/lib/dates";
import { opensLater } from "@/lib/programs";
import { Birthdays } from "@/components/birthdays/Birthdays";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { ContactSection } from "@/components/site/ContactSection";
import { Flame } from "@/components/site/Flame";
import { TransitionLink } from "@/components/site/PageTransition";
import { useDailyWalk } from "@/hooks/useDailyWalk";
import { useSessionSync } from "@/hooks/useSignedIn";
import type { Birthday } from "@/lib/birthdays";
import type { PrayerRequest } from "@/lib/community";
import { DAILY_STEPS, dayKey, type DailyProgress } from "@/lib/dailyWalk";
import type { HomeUpdates } from "@/lib/home";
import { describeReading, isActive, planDays, planStatus, type ReadingPlan } from "@/lib/readingPlans";
import { isNewRecording, type TelegramRecording } from "@/lib/telegram";
import { visionStatement } from "@/lib/vision";

const greetingFor = (hour: number) => {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

interface UpdateRowProps {
  href: string;
  label: string;
  kind: string;
  title: string;
  detail?: ReactNode;
  /** Opens another site in a new tab, without the page transition. */
  external?: boolean;
}

const UpdateRow = ({ href, label, kind, title, detail, external }: UpdateRowProps) => {
  const reducedMotion = useCalmMotion();
  const className =
    "group relative grid gap-2 overflow-hidden px-5 py-7 sm:px-8 md:grid-cols-[11rem_1fr_auto] md:items-center md:gap-8";
  const content = (
    <>
      <span className="absolute inset-0 origin-bottom scale-y-0 bg-flame transition-transform duration-500 ease-out group-hover:scale-y-100 group-focus-visible:scale-y-100" />
      <span className="relative font-medium text-primary transition-colors group-hover:text-flame-foreground group-focus-visible:text-flame-foreground">
        {kind}
      </span>
      <span className="relative min-w-0 transition-colors group-hover:text-flame-foreground group-focus-visible:text-flame-foreground">
        <span className="line-clamp-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl">{title}</span>
        {detail && <span className="mt-2 line-clamp-2 block max-w-3xl opacity-80">{detail}</span>}
      </span>
      <ArrowUpRight className="relative hidden h-10 w-10 transition-transform duration-500 group-hover:rotate-45 group-hover:text-flame-foreground md:block" />
    </>
  );
  return (
    <motion.li
      initial={reducedMotion ? false : { y: 80, opacity: 0 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    >
      {external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
          {content}
        </a>
      ) : (
        <TransitionLink href={href} label={label} className={className}>
          {content}
        </TransitionLink>
      )}
    </motion.li>
  );
};

interface MemberHomeProps {
  userId: string;
  serverDay: string;
  firstName: string;
  progress: DailyProgress;
  updates: HomeUpdates;
  prayer: PrayerRequest | null;
  recording: TelegramRecording | null;
  plans: ReadingPlan[];
  birthdays: Birthday[];
}

const MemberHome = ({ userId, serverDay, firstName, progress, updates, prayer, recording, plans, birthdays }: MemberHomeProps) => {
  useSessionSync(true);
  const { today, devotional, doneSteps, isComplete, streak } = useDailyWalk(progress, serverDay);
  const reducedMotion = useCalmMotion();
  const [greeting, setGreeting] = useState("Welcome");
  useEffect(() => setGreeting(greetingFor(new Date().getHours())), []);

  const { announcements, message, program } = updates;
  const readings = plans.filter(isActive).flatMap((plan) => {
    const reading = planDays(plan, dayKey(today))[0];
    const status = planStatus(plan, dayKey(today), reading);
    return status === "reading" || status === "late" ? [{ plan, text: describeReading(plan, plan.position, reading.to) }] : [];
  });
  const hasUpdates = readings.length > 0 || announcements.length > 0 || message || program || prayer || recording;

  return (
    <>
      <Navbar signedIn />
      <main>
        <section className="overflow-hidden bg-brand text-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 pb-12 pt-10 sm:px-8 md:grid-cols-[1fr_auto] md:items-center md:pb-16 md:pt-14">
            <div className="min-w-0">
              <motion.h1
                className="type-massive text-[clamp(2.9rem,9.5vw,8.5rem)] [overflow-wrap:anywhere]"
                initial={reducedMotion ? false : { fontStretch: "62%", y: 60, opacity: 0 }}
                animate={{ fontStretch: "125%", y: 0, opacity: 1 }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="block">{greeting},</span>
                <span className="block text-flame">{firstName}</span>
              </motion.h1>

              <blockquote className="mt-8 max-w-2xl text-xl font-medium leading-snug sm:text-2xl">
                “{devotional.verse}”
              </blockquote>
              <p className="mt-3">{devotional.reference} (KJV)</p>
            </div>

            <div className="flex items-center gap-6 md:flex-col md:text-center">
              <Flame fill={doneSteps.length / DAILY_STEPS.length} className="h-36 shrink-0 text-white md:h-64" />
              <div>
                <p className="text-xl font-bold">
                  {streak > 0 ? `${streak} ${streak === 1 ? "day" : "days"} in a row` : "Light your flame today"}
                </p>
                <TransitionLink
                  href="/daily"
                  label="Daily Walk"
                  className="mt-4 inline-block rounded-full bg-flame px-6 py-3.5 font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {isComplete ? "Read it again" : doneSteps.length ? "Continue today's walk" : "Start today's walk"}
                </TransitionLink>
              </div>
            </div>
          </div>
        </section>

        <Birthdays userId={userId} initial={birthdays} />

        {hasUpdates && (
          <section className="mx-auto max-w-7xl py-14 md:py-20" aria-labelledby="updates-heading">
            <h2 id="updates-heading" className="px-5 text-2xl font-bold sm:px-8">
              What's new
            </h2>
            <ul className="mt-6 divide-y border-y">
              {readings.map(({ plan, text }) => (
                <UpdateRow key={plan.id} href="/billionaires-corner/reading" label="Reading plans" kind="Today's reading" title={text} detail={plan.title} />
              ))}
              {program && (
                <UpdateRow
                  href="/registration"
                  label="Registration"
                  kind={format(new Date(program.start_date), "d MMMM")}
                  title={program.title}
                  detail={
                    opensLater(program.registration_opens_at)
                      ? `Registration opens ${formatMoment(program.registration_opens_at)}`
                      : program.location
                  }
                />
              )}
              {recording && (
                <UpdateRow
                  external
                  href={recording.url}
                  label="Telegram"
                  kind={isNewRecording(recording) ? "New on Telegram" : "On Telegram"}
                  title={recording.title}
                  detail={[recording.speaker, `Added ${format(new Date(recording.posted_at), "d MMMM yyyy")}. Listen on Telegram`].filter(Boolean).join(". ")}
                />
              )}
              {message && (
                <UpdateRow
                  href="/messages"
                  label="Messages"
                  kind="Latest message"
                  title={message.title}
                  detail={message.speaker}
                />
              )}
              {prayer && (
                <UpdateRow
                  href="/prayer-requests"
                  label="Prayer"
                  kind="Needs prayer"
                  title={prayer.prayer}
                  detail={prayer.name ? `From ${prayer.name}` : "From someone in the family"}
                />
              )}
            </ul>

            {announcements.length > 0 && (
              <ul className="mt-14 grid gap-10 px-5 sm:px-8 md:grid-cols-2 lg:grid-cols-3">
                {announcements.map((item) => (
                  <li key={item.id} className="border-t-4 border-flame pt-4">
                    <h3 className="text-xl font-bold">{item.title}</h3>
                    <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{item.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="bg-flame text-flame-foreground" aria-labelledby="vision-heading">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
            <h2 id="vision-heading" className="text-xl font-bold">
              Our vision
            </h2>
            <p className="mt-4 max-w-5xl text-[clamp(1.7rem,4vw,3.6rem)] font-bold leading-[1.08] tracking-tight">
              {visionStatement.purpose}
            </p>
            <TransitionLink
              href="/vision"
              label="Our Vision"
              className="mt-8 inline-block rounded-full bg-brand px-6 py-3.5 font-bold text-white transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
              See the vision and values
            </TransitionLink>
          </div>
        </section>

        <ContactSection />
      </main>
      <Footer signedIn />
    </>
  );
};

export default MemberHome;
