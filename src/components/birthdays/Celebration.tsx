"use client";

import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { dateOf, firstNameOf, PrayButton, WishForm } from "@/components/birthdays/parts";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { type Birthday, BIRTHDAY_BLESSING } from "@/lib/birthdays";
import { FLAME_HEIGHT, FLAME_PATH, FLAME_WIDTH } from "@/lib/flame";

const EASE = [0.16, 1, 0.3, 1] as const;
const COLOURS = ["text-brand", "text-white", "text-sky"];

// Fixed places instead of random ones, so every flame has its own path but nothing jumps when React renders again.
const FLAMES = Array.from({ length: 26 }, (_, index) => ({
  left: (index * 37) % 100,
  height: 18 + ((index * 13) % 30),
  delay: ((index * 7) % 13) / 10,
  duration: 2.6 + ((index * 11) % 17) / 10,
  turn: index % 2 ? 260 : -200,
  colour: COLOURS[index % COLOURS.length],
}));

/** Small flames that fall once, in place of confetti. */
const FallingFlames = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {FLAMES.map((flame, index) => (
      <motion.svg
        key={index}
        viewBox={`0 0 ${FLAME_WIDTH} ${FLAME_HEIGHT}`}
        className={`absolute top-0 ${flame.colour}`}
        style={{ left: `${flame.left}%`, height: flame.height }}
        initial={{ y: "-20vh", rotate: 0 }}
        animate={{ y: "115vh", rotate: flame.turn }}
        transition={{ duration: flame.duration, delay: 0.3 + flame.delay, ease: "linear" }}
      >
        <path d={FLAME_PATH} fill="currentColor" />
      </motion.svg>
    ))}
  </div>
);

interface CelebrationProps {
  item: Birthday;
  /** More birthdays follow this one. */
  hasNext: boolean;
  onClose: () => void;
}

/** Fills the screen once for each birthday, the next time a member opens the home page. */
export const Celebration = ({ item, hasNext, onClose }: CelebrationProps) => {
  const reducedMotion = useCalmMotion();
  const [sent, setSent] = useState(false);
  const firstName = firstNameOf(item.name);
  const today = item.days_ago === 0;

  const intro = item.is_mine
    ? today
      ? "Your YBFI family is celebrating you today."
      : `Your YBFI family celebrated you on ${dateOf(item)}.`
    : today
      ? `Today is ${item.name}'s birthday. Say a prayer or send a wish.`
      : `${item.name}'s birthday was on ${dateOf(item)}. You can still say a prayer or send a wish.`;

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          asChild
          onOpenAutoFocus={(event) => {
            // Starting on the text box would open the keyboard on a phone, and starting on a button would scroll past the name.
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
        >
          <motion.div
            className="fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-flame text-flame-foreground outline-none"
            initial={reducedMotion ? { opacity: 0 } : { clipPath: "circle(0% at 50% 100%)" }}
            animate={reducedMotion ? { opacity: 1 } : { clipPath: "circle(150% at 50% 100%)" }}
            exit={reducedMotion ? { opacity: 0 } : { clipPath: "circle(0% at 50% 0%)" }}
            transition={{ duration: reducedMotion ? 0.2 : 0.9, ease: [0.76, 0, 0.24, 1] }}
          >
            {!reducedMotion && <FallingFlames />}
            <div className="relative mx-auto grid min-h-full max-w-7xl content-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14">
              <div className="min-w-0">
                <motion.div
                  initial={reducedMotion ? false : { scale: 0, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 170, damping: 14, delay: 0.45 }}
                  className="w-fit"
                >
                  <PersonPhoto name={item.name} photo={item.photo} className="h-32 w-32 rounded-[2rem] bg-brand text-5xl text-white sm:h-44 sm:w-44 lg:h-56 lg:w-56" />
                </motion.div>
                <DialogPrimitive.Title asChild>
                  <motion.h2
                    className="type-massive mt-6 text-[clamp(2.7rem,8vw,6.5rem)] !leading-none [overflow-wrap:anywhere]"
                    initial={reducedMotion ? false : { fontStretch: "62%", y: 80, opacity: 0 }}
                    animate={{ fontStretch: "125%", y: 0, opacity: 1 }}
                    transition={{ duration: 1.1, delay: 0.4, ease: EASE }}
                  >
                    <span className="block">Happy birthday,</span>
                    <span className="block text-brand">{firstName}</span>
                  </motion.h2>
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-5 max-w-xl text-xl font-medium leading-snug [overflow-wrap:anywhere]">{intro}</DialogPrimitive.Description>
              </div>

              <motion.div
                className="min-w-0 space-y-7 rounded-[2rem] bg-background p-6 text-foreground sm:p-9"
                initial={reducedMotion ? false : { y: 120, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.65, ease: EASE }}
              >
                <blockquote className="text-xl font-semibold leading-snug">
                  {BIRTHDAY_BLESSING.lines.map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                  <footer className="mt-2 text-base font-normal text-muted-foreground">{BIRTHDAY_BLESSING.reference}</footer>
                </blockquote>
                {item.is_mine ? (
                  <p className="text-lg">
                    {item.wishes.length || item.prayer_count
                      ? "Your prayers and wishes are waiting for you on the home page."
                      : "The prayers and wishes people send you will show on your home page."}
                  </p>
                ) : (
                  <>
                    <PrayButton item={item} />
                    {sent ? (
                      <p role="status" className="text-lg font-bold">Your wish is sent. {firstName} will see it on the home page.</p>
                    ) : (
                      <WishForm item={item} onSent={() => setSent(true)} />
                    )}
                  </>
                )}
                <Button size="lg" variant={sent || item.is_mine ? "default" : "outline"} className="w-full" onClick={onClose}>
                  {hasNext ? "Next birthday" : item.is_mine || sent || item.prayed_by_me ? "Continue" : "Not now"}
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
