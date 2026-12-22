"use client";

import { useRef } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { motion, useScroll, useTransform } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { formatMoment } from "@/lib/dates";
import { opensLater } from "@/lib/programs";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { ContactSection } from "@/components/site/ContactSection";
import { Flame } from "@/components/site/Flame";
import { FlameHero } from "@/components/site/FlameHero";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { StretchText } from "@/components/site/StretchText";
import { useSessionSync } from "@/hooks/useSignedIn";
import type { Testimony } from "@/lib/community";
import type { Devotional } from "@/data/devotionals";
import type { HomeUpdates } from "@/lib/home";
import { cn } from "@/lib/utils";
import { coreValues, pillars, type Pillar, type PillarName } from "@/lib/vision";

const panels: Record<PillarName, { image: string; alt: string; colours: string }> = {
  Gospel: {
    image: "/images/gallery/prayer.jpg",
    alt: "Three young people kneeling in prayer",
    colours: "bg-flame text-flame-foreground",
  },
  Growth: {
    image: "/images/gallery/mentoring.jpg",
    alt: "Two young women holding hands and praying together",
    colours: "bg-sky text-sky-foreground",
  },
  Gold: {
    image: "/images/gallery/youth-outdoor-3.jpg",
    alt: "Young women smiling as they walk along a sunny path",
    colours: "bg-ink text-white",
  },
  Generations: {
    image: "/images/gallery/youth-outdoor-1.jpg",
    alt: "Five young members of YBFI laughing together outdoors",
    colours: "bg-brand text-white",
  },
};

const PillarPanel = ({ pillar, index }: { pillar: Pillar; index: number }) => {
  const ref = useRef<HTMLElement>(null);
  const { image, alt, colours } = panels[pillar.name];
  const reducedMotion = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const imageY = useTransform(scrollYProgress, [0, 1], reducedMotion ? ["0%", "0%"] : ["45%", "0%"]);
  const rotate = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [index % 2 ? -14 : 14, 0]);

  return (
    <section
      ref={ref}
      className={cn("sticky top-0 flex min-h-svh flex-col justify-between overflow-hidden px-5 pb-8 pt-24 sm:px-8 sm:pb-12", colours)}
    >
      <h2>
        <StretchText className={pillar.name.length > 6 ? "text-[min(11.4vw,42svh)]" : "text-[min(20vw,42svh)]"}>{pillar.name}</StretchText>
      </h2>
      <div className="mt-8 grid items-end gap-8 md:grid-cols-2">
        <div>
          <p className="max-w-[26ch] text-2xl font-medium leading-tight sm:text-3xl lg:text-4xl">{pillar.text}</p>
          <p className="mt-5 text-lg font-semibold">{pillar.scripture}</p>
        </div>
        <motion.div
          className="relative h-[30svh] w-full overflow-hidden rounded-2xl md:h-[46svh]"
          style={{ y: imageY, rotate }}
        >
          <Image src={image} alt={alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        </motion.div>
      </div>
    </section>
  );
};

interface WelcomeProps {
  devotional: Devotional;
  program: HomeUpdates["program"];
  testimonies: Testimony[];
}

const Welcome = ({ devotional, program, testimonies }: WelcomeProps) => {
  useSessionSync(false);
  return (
    <>
      <Navbar signedIn={false} />
      <main>
        <FlameHero />

        <div className="relative">
          {pillars.map((pillar, index) => (
            <PillarPanel key={pillar.name} pillar={pillar} index={index} />
          ))}
        </div>

        <section className="relative bg-flame py-20 text-flame-foreground md:py-28" aria-labelledby="values-heading">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 id="values-heading" className="text-xl font-semibold">
              Our core values
            </h2>
            <ul className="mt-6">
              {coreValues.map((value, index) => (
                <Rise as="li" key={value.name} index={index} className="border-t-2 border-current py-3 last:border-b-2">
                  <span className="type-massive block text-[clamp(2.6rem,8vw,7rem)]">{value.name}</span>
                </Rise>
              ))}
            </ul>
            <TransitionLink
              href="/vision"
              label="Our Vision"
              className="mt-10 inline-block rounded-full bg-brand px-8 py-4 text-lg font-bold text-white transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current"
            >
              Read our vision
            </TransitionLink>
          </div>
        </section>

        <section className="relative bg-background py-24 md:py-36">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-xl font-semibold text-primary">Today&apos;s word</h2>
              <blockquote className="mt-4 text-[clamp(1.8rem,4.2vw,3.8rem)] font-bold leading-[1.08] tracking-tight">
                “{devotional.verse}”
              </blockquote>
              <p className="mt-5 text-lg font-medium">{devotional.reference} (KJV)</p>
              <p className="mt-8 max-w-lg text-lg text-muted-foreground">
                Members get a new verse, a confession to say aloud and someone to pray for every day.
              </p>
            </div>
            <Flame fill={0.7} className="mx-auto h-64 text-primary lg:h-96" />
          </div>
        </section>

        {program && (
          <section className="relative bg-brand py-20 text-white md:py-28">
            <div className="mx-auto max-w-7xl px-5 sm:px-8">
              <p className="text-xl font-semibold text-flame">Next programme</p>
              <h2 className="mt-3 text-[clamp(2.4rem,7vw,6.5rem)] font-extrabold leading-[0.95] tracking-tight [overflow-wrap:anywhere]">
                {program.title}
              </h2>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-6">
                <p className="text-xl">
                  {format(new Date(program.start_date), "EEEE, d MMMM yyyy")}
                  {program.location && <span className="block text-white/85">{program.location}</span>}
                  {opensLater(program.registration_opens_at) && (
                    <span className="mt-2 block font-semibold">Registration opens {formatMoment(program.registration_opens_at)}</span>
                  )}
                </p>
                <TransitionLink
                  href="/auth?join"
                  label="Welcome"
                  className="rounded-full bg-white px-8 py-4 text-lg font-bold text-brand transition-transform duration-300 hover:scale-105"
                >
                  Sign up to register
                </TransitionLink>
              </div>
            </div>
          </section>
        )}

        {testimonies.length > 0 && (
          <section className="relative bg-background py-20 md:py-28">
            <div className="mx-auto max-w-7xl px-5 sm:px-8">
              <h2>
                <StretchText className="text-[clamp(2.8rem,9vw,8rem)]">Testimonies</StretchText>
              </h2>
              <ul className="mt-12 divide-y border-y">
                {testimonies.map((item) => (
                  <li key={item.id} className="grid gap-3 py-8 md:grid-cols-[14rem_1fr] md:gap-10">
                    <p className="font-semibold">{item.name}</p>
                    <p className="line-clamp-5 max-w-3xl text-xl leading-snug sm:text-2xl">{item.testimony}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <ContactSection />
      </main>
      <Footer signedIn={false} />
    </>
  );
};

export default Welcome;
