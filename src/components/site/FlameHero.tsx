"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  animate,
  motion,
  useMotionValue,
  useScroll,
  useTransform,
} from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { TransitionLink } from "@/components/site/PageTransition";
import { coverScale, flamePath } from "@/lib/flame";

const SPRING_OUT = [0.16, 1, 0.3, 1] as const;

/** The opening screen: a photo inside the logo's flame, which opens to fill the screen on scroll. */
export const FlameHero = () => {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useCalmMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const intro = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: stage.clientWidth, height: stage.clientHeight })
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const ready = size.width > 0;
  useEffect(() => {
    if (!ready) return;
    if (reducedMotion) {
      intro.set(1);
      return;
    }
    const controls = animate(intro, 1, { duration: 1.3, delay: 0.15, ease: SPRING_OUT });
    return () => controls.stop();
  }, [ready, reducedMotion, intro]);

  const clipPath = useTransform(() => {
    const { width, height } = size;
    if (!width) return 'path("M0 0Z")';
    // On a phone the flame stands between the two words. On a wide screen it stands to the right.
    const wide = width >= 768;
    const start = wide ? (height * 0.62) / 170 : Math.min((height * 0.44) / 170, (width * 0.6) / 100);
    const x = width * (wide ? 0.77 : 0.5);
    const y = height * (wide ? 0.42 : 0.44);
    const opened = Math.min(scrollYProgress.get() / 0.7, 1);
    // Cubed, so that it opens slowly and then rushes past the edges.
    const scale = start * intro.get() + (coverScale(width, height) - start) * opened ** 3;
    return `path("${flamePath(x, y, scale)}")`;
  });

  const photoScale = useTransform(scrollYProgress, [0, 0.8], [1.18, 1]);
  // On a wide screen the flame is off centre, so start with the smiling face moved into it.
  const wideScreen = size.width >= 768;
  const photoX = useTransform(scrollYProgress, [0, 0.35], [wideScreen ? "28%" : "0%", "0%"]);
  const photoY = useTransform(scrollYProgress, [0, 0.35], [wideScreen ? "-20%" : "0%", "0%"]);
  const leftX = useTransform(scrollYProgress, [0, 0.55], ["0%", "-115%"]);
  const rightX = useTransform(scrollYProgress, [0, 0.55], ["0%", "115%"]);
  const introStretch = useTransform(intro, [0, 1], ["62%", "125%"]);
  const introOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const captionOpacity = useTransform(scrollYProgress, [0.68, 0.82], [0, 1]);
  const captionY = useTransform(scrollYProgress, [0.68, 0.86], [80, 0]);
  const word = "type-massive block text-[min(16.8vw,36svh)]";

  return (
    <div ref={trackRef} className="relative -mt-16 h-[260svh] bg-brand">
      <div ref={stageRef} className="sticky top-0 h-svh overflow-hidden text-white">
        <motion.div className="absolute inset-0" style={{ clipPath }}>
          <motion.div className="absolute inset-0" style={{ x: photoX, y: photoY, scale: photoScale }}>
            <Image
              src="/images/gallery/youth-outdoor-2.jpg"
              alt="Five young members of YBFI smiling together on a green hillside"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[50%_42%]"
            />
          </motion.div>
          <motion.div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent"
            style={{ opacity: captionOpacity }}
          />
        </motion.div>

        <h1 className="absolute inset-x-0 top-[17%] flex h-[53%] [@media(max-height:700px)]:h-[49%] flex-col justify-between px-4 sm:px-8 md:top-[22%] md:h-auto md:gap-[2svh]">
          <motion.span className={word} style={{ x: leftX, fontStretch: introStretch }}>
            Young
          </motion.span>{" "}
          <motion.span className={`${word} text-right md:text-left`} style={{ x: rightX, fontStretch: introStretch }}>
            Builders
          </motion.span>
        </h1>

        <motion.div
          className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-5 px-5 pb-8 sm:flex-row sm:items-end sm:justify-between sm:px-8"
          style={{ opacity: introOpacity }}
        >
          <p className="max-w-md text-lg leading-snug sm:text-xl">
            Young Builders Foundation International (YBFI) is a family growing in the Word of Faith and the power of God.
          </p>
          <TransitionLink
            href="/auth?join"
            label="Welcome"
            className="shrink-0 rounded-full bg-flame px-8 py-4 text-lg font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Join the family
          </TransitionLink>
        </motion.div>

        <motion.p
          className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-10 text-[clamp(1.9rem,5vw,4.5rem)] font-bold leading-[1.02] tracking-tight sm:px-8 sm:pb-14"
          style={{ opacity: captionOpacity, y: captionY }}
        >
          <span className="block max-w-[18ch]">Building a generation on faith.</span>
        </motion.p>
      </div>
    </div>
  );
};
