"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { cn } from "@/lib/utils";

/** A very large word that widens as it scrolls into view. */
export const StretchText = ({ children, className }: { children: string; className?: string }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.25"] });
  const fontStretch = useTransform(scrollYProgress, [0, 1], ["62%", "125%"]);

  return (
    <motion.span
      ref={ref}
      className={cn("type-massive block", className)}
      style={reducedMotion ? undefined : { fontStretch }}
    >
      {children}
    </motion.span>
  );
};
