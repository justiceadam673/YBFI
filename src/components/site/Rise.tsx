"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";

interface RiseProps {
  as?: "li" | "div" | "section";
  /** Position in a row, so that neighbours follow each other. */
  index?: number;
  className?: string;
  children: ReactNode;
}

/** Content that rises into place when it is scrolled to. */
export const Rise = ({ as = "div", index = 0, className, children }: RiseProps) => {
  const reducedMotion = useCalmMotion();
  const Element = motion[as];
  return (
    <Element
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 70 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.8, delay: (index % 3) * 0.08, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Element>
  );
};
