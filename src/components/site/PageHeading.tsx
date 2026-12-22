"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { cn } from "@/lib/utils";

interface PageHeadingProps {
  title: string;
  intro: string;
  className?: string;
  titleClassName?: string;
  children?: ReactNode;
}

/** The large coloured band at the top of a page. */
export const PageHeading = ({ title, intro, className, titleClassName, children }: PageHeadingProps) => {
  const reducedMotion = useCalmMotion();
  return (
    <section className={cn("overflow-hidden", className)}>
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-12 sm:px-8 md:pb-14 md:pt-20">
        <motion.h1
          className={cn("type-massive text-[clamp(2.7rem,11.5vw,11rem)]", titleClassName)}
          initial={reducedMotion ? false : { fontStretch: "62%", y: 60 }}
          animate={{ fontStretch: "125%", y: 0 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        >
          {title}
        </motion.h1>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <p className="max-w-xl text-lg leading-snug sm:text-xl">{intro}</p>
          {children}
        </div>
      </div>
    </section>
  );
};
