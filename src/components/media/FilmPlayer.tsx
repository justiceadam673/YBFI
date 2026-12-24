"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type FilmParts, filmPainter } from "@/lib/filmDraw";
import { clock } from "@/lib/teachings";

/** The preview is drawn at half the size of the video, which phones can do without stutters. */
const PREVIEW_SCALE = 0.5;
/** A moment at which the title is on screen. */
const POSTER_AT = 6.6;

interface FilmPlayerProps {
  parts: FilmParts;
  size: { width: number; height: number };
  sound: () => Promise<AudioBuffer>;
  /** Stops the preview while the video is being made. */
  busy: boolean;
}

export const FilmPlayer = ({ parts, size, sound, busy }: FilmPlayerProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useRef<(time: number) => void>(() => {});
  const time = useRef(POSTER_AT);
  const running = useRef<{ context: AudioContext; frame: number } | null>(null);
  const attempt = useRef(0);
  const [at, setAt] = useState(POSTER_AT);
  const [state, setState] = useState<"still" | "loading" | "playing">("still");
  const { seconds } = parts.film;

  const stop = useCallback(() => {
    attempt.current += 1;
    if (running.current) {
      cancelAnimationFrame(running.current.frame);
      running.current.context.close();
      running.current = null;
    }
    setState("still");
  }, []);

  useEffect(() => {
    stop();
    const target = canvas.current!;
    target.width = size.width * PREVIEW_SCALE;
    target.height = size.height * PREVIEW_SCALE;
    draw.current = filmPainter(target, size.width, size.height, parts);
    time.current = Math.min(time.current, parts.film.seconds - 0.1);
    setAt(time.current);
    draw.current(time.current);
  }, [parts, size, stop]);

  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (busy) stop();
  }, [busy, stop]);

  const seek = (to: number) => {
    stop();
    time.current = to;
    setAt(to);
    draw.current(to);
  };

  const play = async () => {
    if (state !== "still") return stop();
    const mine = (attempt.current += 1);
    // Phones allow sound only when it is asked for by the tap itself, before the mix is ready.
    const context = new AudioContext();
    setState("loading");
    try {
      const mix = await sound();
      if (attempt.current !== mine) return void context.close();
      // The poster is a moment inside the film, but a first play starts at the beginning.
      const from = time.current === POSTER_AT || time.current > seconds - 0.3 ? 0 : time.current;
      const source = context.createBufferSource();
      source.buffer = mix;
      source.connect(context.destination);
      const start = context.currentTime + 0.05;
      source.start(start, from);
      setState("playing");
      let shown = 0;
      const step = () => {
        const now = Math.max(from, from + context.currentTime - start);
        if (now >= seconds) {
          stop();
          time.current = seconds;
          return setAt(seconds);
        }
        time.current = now;
        draw.current(now);
        // The bar need not move sixty times a second.
        if (now - shown > 0.2 || now < shown) setAt((shown = now));
        running.current = { context, frame: requestAnimationFrame(step) };
      };
      running.current = { context, frame: requestAnimationFrame(step) };
    } catch (error) {
      context.close();
      if (attempt.current === mine) setState("still");
      toast.error((error as Error).message);
    }
  };

  return (
    <div>
      <canvas ref={canvas} role="img" aria-label={`Preview of the video ${parts.plan.title}`} onClick={busy ? undefined : play} className="mx-auto max-h-[52svh] max-w-full cursor-pointer rounded-xl shadow-elevated lg:max-h-[60svh]" />
      <div className="mt-4 flex items-center gap-3">
        <Button size="icon" aria-label={state === "still" ? "Play the preview" : "Pause"} disabled={busy} onClick={play}>
          {state === "loading" ? <Loader2 className="animate-spin" /> : state === "playing" ? <Pause /> : <Play />}
        </Button>
        <input type="range" aria-label="Move through the video" min={0} max={seconds} step={0.05} value={at} disabled={busy} onChange={(event) => seek(Number(event.target.value))} className="h-11 min-w-0 flex-1 accent-primary" />
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{clock(at)} / {clock(seconds)}</span>
      </div>
    </div>
  );
};
