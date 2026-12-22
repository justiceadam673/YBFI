"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { FLAME_HEIGHT, FLAME_PATH, FLAME_WIDTH } from "@/lib/flame";
import { cn } from "@/lib/utils";

interface FlameProps {
  /** How full the flame is, from 0 to 1. */
  fill?: number;
  className?: string;
}

/** The logo's flame, filled from the bottom like a lamp. */
export const Flame = ({ fill = 1, className }: FlameProps) => {
  const id = useId();
  const top = FLAME_HEIGHT * (1 - Math.min(Math.max(fill, 0), 1));

  return (
    <svg
      viewBox={`-3 -4 ${FLAME_WIDTH + 6} ${FLAME_HEIGHT + 8}`}
      className={cn("overflow-visible", className)}
      aria-hidden="true"
    >
      <clipPath id={id}>
        <path d={FLAME_PATH} />
      </clipPath>
      <path d={FLAME_PATH} fill="currentColor" opacity={0.16} />
      <g clipPath={`url(#${id})`}>
        <motion.rect
          x={0}
          width={FLAME_WIDTH}
          height={FLAME_HEIGHT}
          fill="hsl(43 100% 49%)"
          initial={{ y: FLAME_HEIGHT }}
          animate={{ y: top }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </g>
      <path d={FLAME_PATH} fill="none" stroke="currentColor" strokeWidth={3} />
    </svg>
  );
};
