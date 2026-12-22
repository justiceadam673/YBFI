import { useEffect, useReducer, useState } from "react";

/** The current time, updated every second. */
export const useNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

const LONGEST_WAIT = 12 * 3_600_000;

/** Renders the component again when the first of these times that is still ahead arrives. */
export const useRenderAt = (times: (string | null | undefined)[]) => {
  const [turn, renderAgain] = useReducer((count: number) => count + 1, 0);
  const next = Math.min(...times.map((time) => (time ? Date.parse(time) : 0)).filter((time) => time > Date.now()));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    // Browsers can't wait longer than about 24 days in one go, so a far-off time is reached in steps.
    const timer = setTimeout(renderAgain, Math.min(Math.max(next - Date.now(), 0) + 50, LONGEST_WAIT));
    return () => clearTimeout(timer);
  }, [next, turn]);
};
