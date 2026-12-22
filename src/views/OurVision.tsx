"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { Flame } from "@/components/site/Flame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { StretchText } from "@/components/site/StretchText";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { useSessionSync } from "@/hooks/useSignedIn";
import { cn } from "@/lib/utils";
import { coreValues, pillars, visionStatement, type Pillar, type PillarName } from "@/lib/vision";

const pillarColours: Record<PillarName, string> = {
  Gospel: "bg-brand text-white",
  Growth: "bg-sky text-sky-foreground",
  Gold: "bg-flame text-flame-foreground",
  Generations: "bg-white text-flame-foreground",
};

const valueColours = [
  "bg-flame text-flame-foreground",
  "bg-brand text-white",
  "bg-sky text-sky-foreground",
  "bg-ink text-white",
  "bg-flame text-flame-foreground",
];

/** The problem stands in outline until the pillar sweeps across and covers it. */
const PillarRow = ({ pillar }: { pillar: Pillar }) => {
  const ref = useRef<HTMLLIElement>(null);
  const reducedMotion = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "start 0.35"] });
  const clipPath = useTransform(scrollYProgress, [0, 1], ["inset(0 100% 0 0)", "inset(0 0% 0 0)"]);
  const word = "type-massive block px-5 py-[2.5vw] text-[11.4vw] sm:px-8";

  return (
    <li ref={ref}>
      <div className="relative overflow-hidden border-t border-white/25">
        <span aria-hidden="true" className={cn(word, "text-white/45")}>
          {pillar.problem}
        </span>
        <motion.h3
          className={cn(word, "absolute inset-0", pillarColours[pillar.name])}
          style={reducedMotion ? undefined : { clipPath }}
        >
          {pillar.name}
        </motion.h3>
      </div>
      <div className="grid gap-3 px-5 pb-14 pt-6 sm:px-8 md:grid-cols-[1fr_2fr] md:gap-10 md:pb-20">
        <p className="text-lg font-semibold text-flame">Solving {pillar.problem.toLowerCase()}</p>
        <div>
          <p className="max-w-[34ch] text-2xl font-medium leading-tight sm:text-3xl">{pillar.text}</p>
          <p className="mt-3 font-semibold">{pillar.scripture}</p>
        </div>
      </div>
    </li>
  );
};

const OurVision = ({ signedIn }: { signedIn: boolean }) => {
  useSessionSync(signedIn);
  const reducedMotion = useCalmMotion();

  return (
    <>
      <Navbar signedIn={signedIn} />
      <main>
        <section className="overflow-hidden bg-brand text-white">
          <div className="grid min-h-[calc(100svh-4rem)] content-between gap-10 px-5 pb-12 pt-12 sm:px-8 md:pb-16 md:pt-16">
            <motion.h1
              className="type-massive text-[min(23vw,19rem)]"
              initial={reducedMotion ? false : { fontStretch: "62%", y: 60 }}
              animate={{ fontStretch: "125%", y: 0 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            >
              Vision
            </motion.h1>
            <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
              <p className="max-w-[24ch] text-[clamp(2rem,5vw,4.6rem)] font-bold leading-[1.05] tracking-tight">
                {visionStatement.purpose}
              </p>
              <Flame className="h-36 justify-self-end text-white md:h-72" />
            </div>
          </div>
        </section>

        <section className="bg-ink pt-20 text-white md:pt-32" aria-label="What we solve, and how">
          <p className="max-w-[30ch] px-5 pb-16 text-[clamp(1.8rem,4.4vw,4rem)] font-bold leading-[1.08] tracking-tight sm:px-8 md:pb-24">
            {visionStatement.mission}
          </p>
          <ul>
            {pillars.map((pillar) => (
              <PillarRow key={pillar.name} pillar={pillar} />
            ))}
          </ul>
        </section>

        <section aria-labelledby="core-values">
          <h2 id="core-values" className="px-5 py-16 text-[clamp(2rem,5vw,4.6rem)] font-extrabold leading-none sm:px-8 md:py-24">
            Core values
          </h2>
          {coreValues.map((value, index) => (
            <article key={value.name} className={cn("overflow-hidden px-5 py-14 sm:px-8 md:py-24", valueColours[index % valueColours.length])}>
              <h3>
                <StretchText className="text-[12.4vw]">{value.name}</StretchText>
              </h3>
              <Rise className="mt-8 md:ml-auto md:mt-12 md:w-2/3">
                <p className="max-w-[52ch] text-xl font-medium leading-snug sm:text-2xl lg:text-3xl lg:leading-snug">{value.text}</p>
              </Rise>
            </article>
          ))}
        </section>

        <section className="px-5 py-20 text-center sm:px-8 md:py-28">
          <TransitionLink
            href={signedIn ? "/daily" : "/auth?join"}
            label={signedIn ? "Daily Walk" : "Welcome"}
            className="inline-block rounded-full bg-brand px-8 py-4 text-lg font-bold text-white transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {signedIn ? "Go to today's walk" : "Join the family"}
          </TransitionLink>
        </section>
      </main>
      <Footer signedIn={signedIn} />
    </>
  );
};

export default OurVision;
