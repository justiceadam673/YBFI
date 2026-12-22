"use client";

import {
  createContext,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { animate, motion, MotionConfig } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { coverScale, flamePath } from "@/lib/flame";

type Origin = { x: number; y: number };
type Go = (href: string, label: string, origin?: Origin) => void;

const TransitionContext = createContext<Go | null>(null);

const COVER_EASE = [0.7, 0, 0.3, 1] as const;
const REVEAL_EASE = [0.76, 0, 0.24, 1] as const;
// If a page is slow or fails, uncover the screen anyway.
const MAX_COVERED_MS = 6000;

/**
 * The page change: the logo's flame grows from where you tapped until it fills
 * the screen, shows the name of the next page, then opens as a window onto it.
 */
export const PageTransitionProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const reducedMotion = useCalmMotion();
  const [label, setLabel] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const goldRef = useRef<SVGPathElement>(null);
  const blueRef = useRef<SVGPathElement>(null);
  const target = useRef<string | null>(null);
  const covered = useRef(false);
  const arrived = useRef(false);

  const reveal = useCallback(() => {
    if (!target.current || !covered.current) return;
    target.current = null;
    covered.current = false;
    const { innerWidth: w, innerHeight: h } = window;
    goldRef.current?.setAttribute("d", "");
    setLabel(null);
    animate(0, coverScale(w, h), {
      duration: 0.75,
      ease: REVEAL_EASE,
      onUpdate: (scale) =>
        blueRef.current?.setAttribute("d", `M0 0H${w}V${h}H0Z${flamePath(w / 2, h / 2, scale)}`),
      onComplete: () => {
        blueRef.current?.setAttribute("d", "");
        setSize({ width: 0, height: 0 });
      },
    });
  }, []);

  useEffect(() => {
    if (target.current === pathname) {
      arrived.current = true;
      reveal();
    }
  }, [pathname, reveal]);

  const go = useCallback<Go>(
    (href, nextLabel, origin) => {
      const path = new URL(href, window.location.href).pathname;
      if (reducedMotion || path === window.location.pathname) {
        router.push(href);
        return;
      }
      if (target.current) return;

      const { innerWidth: w, innerHeight: h } = window;
      const { x, y } = origin ?? { x: w / 2, y: h / 2 };
      const full = coverScale(w, h);
      target.current = path;
      arrived.current = false;
      setSize({ width: w, height: h });
      setLabel(nextLabel);
      router.prefetch(href);

      const grow = (ref: typeof goldRef, delay: number) =>
        animate(0, full, {
          duration: 0.55,
          delay,
          ease: COVER_EASE,
          onUpdate: (scale) => ref.current?.setAttribute("d", flamePath(x, y, scale)),
        });

      grow(goldRef, 0);
      grow(blueRef, 0.09).then(() => {
        covered.current = true;
        router.push(href);
        window.setTimeout(() => {
          if (target.current === path) reveal();
        }, MAX_COVERED_MS);
      });
    },
    [reducedMotion, reveal, router]
  );

  return (
    <TransitionContext.Provider value={go}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[100] ${size.width ? "" : "pointer-events-none"}`}
      >
        <svg width="100%" height="100%" className="absolute inset-0">
          <path ref={goldRef} fill="hsl(43 100% 49%)" />
          <path ref={blueRef} fill="hsl(234 86% 45%)" fillRule="evenodd" />
        </svg>
        {label && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden px-5">
            <motion.span
              className="type-massive block text-center text-[clamp(3rem,13vw,13rem)] text-white"
              initial={{ y: "70vh", fontStretch: "62%" }}
              animate={{ y: 0, fontStretch: "125%" }}
              transition={{ duration: 0.7, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {label}
            </motion.span>
          </div>
        )}
      </div>
    </TransitionContext.Provider>
  );
};

export const usePageTransition = () => {
  const go = useContext(TransitionContext);
  const router = useRouter();
  return useCallback<Go>(
    (href, label, origin) => (go ? go(href, label, origin) : router.push(href)),
    [go, router]
  );
};

type TransitionLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  /** The page name shown while the page changes. */
  label: string;
};

/** A normal link that plays the page change. It still opens in a new tab as usual. */
export const TransitionLink = ({ href, label, onClick, ...props }: TransitionLinkProps) => {
  const go = usePageTransition();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    // A keyboard click has no position, so the flame starts from the centre.
    const origin = event.detail > 0 ? { x: event.clientX, y: event.clientY } : undefined;
    go(href, label, origin);
  };

  return <Link href={href} onClick={handleClick} {...props} />;
};
