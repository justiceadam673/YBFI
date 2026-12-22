import { useLayoutEffect, useRef } from "react";

/** Shrinks text until it fits within maxHeight, so long names and roles stay fully visible. */
export function useAutoFitText<Element extends HTMLElement>(text: string, maxPx: number, minPx: number, maxHeight: number) {
  const ref = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const element = ref.current;
      if (!element) return;
      // Reduced-motion styles give everything a tiny transition, which would make each measurement one step old.
      element.style.transition = "none";
      let size = maxPx;
      element.style.fontSize = `${size}px`;
      while (size > minPx && (element.scrollHeight > maxHeight || element.scrollWidth > element.clientWidth)) {
        size -= 1;
        element.style.fontSize = `${size}px`;
      }
    };
    fit();
    // Letters change width once the site's font has loaded.
    let current = true;
    document.fonts?.ready.then(() => current && fit());
    return () => {
      current = false;
    };
  }, [text, maxPx, minPx, maxHeight]);

  return ref;
}
