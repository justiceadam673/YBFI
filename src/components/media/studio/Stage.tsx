"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import type { Working } from "@/components/media/studio/useStudio";
import { drawDesign, drawStroke, touches } from "@/lib/design/render";
import { formatOf, newElementId, type BrushKey, type Design, type DesignElement, type Stroke } from "@/lib/design/types";
import { cn } from "@/lib/utils";

export interface Brush {
  brush: BrushKey;
  color: string;
  /** As a share of the page. */
  width: number;
  petals: number;
  mirror: boolean;
  /** 0 is off; otherwise how many repeats fit across the page. */
  repeats: number;
}

type Handle = "nw" | "ne" | "se" | "sw" | "n" | "e" | "s" | "w" | "turn";
const HANDLES: { key: Handle; x: number; y: number; cursor: string }[] = [
  { key: "nw", x: 0, y: 0, cursor: "nwse-resize" }, { key: "ne", x: 1, y: 0, cursor: "nesw-resize" }, { key: "se", x: 1, y: 1, cursor: "nwse-resize" }, { key: "sw", x: 0, y: 1, cursor: "nesw-resize" },
  { key: "n", x: 0.5, y: 0, cursor: "ns-resize" }, { key: "e", x: 1, y: 0.5, cursor: "ew-resize" }, { key: "s", x: 0.5, y: 1, cursor: "ns-resize" }, { key: "w", x: 0, y: 0.5, cursor: "ew-resize" },
];

interface Point { x: number; y: number }
interface Gesture {
  kind: "move" | "resize" | "turn" | "pinch";
  handle?: Handle;
  start: Point;
  /** The two fingers of a pinch. */
  second?: Point;
  element: DesignElement;
  moved: boolean;
}

/** The element with everything that has a size made larger or smaller. */
const grow = (element: DesignElement, by: number): Partial<DesignElement> => ({
  w: element.w * by,
  h: element.h * by,
  ...(element.kind === "text" ? { size: element.size * by } : {}),
  ...(element.kind === "shape" && element.stroke ? { stroke: { ...element.stroke, width: element.stroke.width * by } } : {}),
  ...((element.kind === "shape" || element.kind === "photo") && element.radius ? { radius: element.radius * by } : {}),
}) as Partial<DesignElement>;

/** The design itself: tap to select, drag to move, pull the corners, turn, or draw on it. */
export const Stage = ({ studio, brush, onDrawn, className }: { studio: Working; brush: Brush | null; onDrawn: (id: string) => void; className?: string }) => {
  const { design, selected, select, version, pictures, change, edit } = studio;
  const { width: W, height: H } = formatOf(design.format);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const gesture = useRef<Gesture | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const stroke = useRef<Stroke | null>(null);

  // The design is shown as large as its frame allows.
  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const fit = () => {
      const scale = Math.min(box.clientWidth / W, box.clientHeight / H);
      setSize({ width: Math.floor(W * scale), height: Math.floor(H * scale) });
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(box);
    fit();
    return () => watcher.disconnect();
  }, [W, H]);

  const scale = size.width / W || 1;
  const sharp = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  useEffect(() => {
    if (!canvas.current || !size.width) return;
    const target = canvas.current;
    const paint = requestAnimationFrame(() => drawDesign(target, design, pictures, Math.min(W, size.width * sharp)));
    return () => cancelAnimationFrame(paint);
  }, [design, pictures, version, size.width, sharp, W]);

  const at = (event: { clientX: number; clientY: number }): Point => {
    const box = canvas.current!.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * W, y: ((event.clientY - box.top) / box.height) * H };
  };

  const drawLive = () => {
    const target = sheet.current;
    if (!target) return;
    target.width = size.width * sharp;
    target.height = size.height * sharp;
    const ctx = target.getContext("2d");
    if (!ctx || !stroke.current) return;
    ctx.scale((size.width * sharp) / W, (size.height * sharp) / H);
    drawStroke(ctx, stroke.current, W, H);
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button > 0) return;
    const point = at(event);
    fingers.current.set(event.pointerId, point);
    if (brush) {
      if (fingers.current.size > 1) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      stroke.current = { brush: brush.brush, color: brush.color, width: brush.width * W, points: [point.x, point.y], petals: brush.petals, mirror: brush.mirror, tile: brush.repeats ? W / brush.repeats : 0 };
      drawLive();
      return;
    }
    const handle = (event.target as HTMLElement).closest<HTMLElement>("[data-handle]")?.dataset.handle as Handle | undefined;
    if (selected && !selected.locked && fingers.current.size === 2) {
      const [first, second] = [...fingers.current.values()];
      gesture.current = { kind: "pinch", start: first, second, element: selected, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (selected && handle) {
      gesture.current = { kind: handle === "turn" ? "turn" : "resize", handle, start: point, element: selected, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const near = 10 / scale;
    const found = [...design.elements].reverse().find((element) => touches(element, point.x, point.y, near));
    // Dragging inside what is selected moves it, even when something small lies on top.
    const target = selected && !selected.locked && !selected.hidden && touches(selected, point.x, point.y, near) && event.pointerType !== "mouse" ? selected : found;
    if (!target) return select(null);
    // Something as large as the page is only moved once it is selected, or every slip would shift the background.
    const large = target.w * target.h > W * H * 0.6 && target.id !== selected?.id;
    if (target.id !== selected?.id) select(target.id);
    if (large) return;
    gesture.current = { kind: "move", start: point, element: target, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.has(event.pointerId)) return;
    const point = at(event);
    fingers.current.set(event.pointerId, point);
    if (brush) {
      if (!stroke.current) return;
      const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const each of events.length ? events : [event.nativeEvent]) {
        const { x, y } = at(each);
        const { points } = stroke.current;
        if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) > W * 0.003) points.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
      }
      return drawLive();
    }
    const now = gesture.current;
    if (!now) return;
    const { element, start } = now;
    const [dx, dy] = [point.x - start.x, point.y - start.y];
    if (!now.moved && now.kind !== "pinch" && Math.hypot(dx, dy) * scale < 4) return;
    now.moved = true;
    if (now.kind === "pinch") {
      const [a, b] = [...fingers.current.values()];
      if (!b || !now.second) return;
      const by = Math.min(8, Math.max(0.1, Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, Math.hypot(now.second.x - start.x, now.second.y - start.y))));
      const turn = ((Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(now.second.y - start.y, now.second.x - start.x)) * 180) / Math.PI;
      return edit(element.id, { ...grow(element, by), angle: Math.round(element.angle + turn), x: element.x + (a.x + b.x - start.x - now.second.x) / 2, y: element.y + (a.y + b.y - start.y - now.second.y) / 2 }, "pinch");
    }
    if (now.kind === "move") {
      let [x, y] = [element.x + dx, element.y + dy];
      const reach = 7 / scale;
      const snap: { x?: number; y?: number } = {};
      const margin = Math.min(W, H) * 0.07;
      for (const [line, own] of [[W / 2, x], [margin, x - element.w / 2], [W - margin, x + element.w / 2], [0, x - element.w / 2], [W, x + element.w / 2]]) if (snap.x === undefined && Math.abs(line - own) < reach) { x += line - own; snap.x = line; }
      for (const [line, own] of [[H / 2, y], [margin, y - element.h / 2], [H - margin, y + element.h / 2], [0, y - element.h / 2], [H, y + element.h / 2]]) if (snap.y === undefined && Math.abs(line - own) < reach) { y += line - own; snap.y = line; }
      setGuides(snap);
      return edit(element.id, { x, y }, "move");
    }
    if (now.kind === "turn") {
      const from = Math.atan2(start.y - element.y, start.x - element.x);
      const to = Math.atan2(point.y - element.y, point.x - element.x);
      let angle = Math.round(element.angle + ((to - from) * 180) / Math.PI);
      const straight = Math.round(angle / 45) * 45;
      if (Math.abs(angle - straight) < 4) angle = straight;
      return edit(element.id, { angle: ((((angle + 180) % 360) + 360) % 360) - 180 }, "turn");
    }
    // Resizing happens along the element's own sides, and the opposite side stays where it is.
    const turn = (element.angle * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [lx, ly] = [dx * cos + dy * sin, -dx * sin + dy * cos];
    const sx = now.handle!.includes("e") ? 1 : now.handle!.includes("w") ? -1 : 0;
    const sy = now.handle!.includes("s") ? 1 : now.handle!.includes("n") ? -1 : 0;
    const least = Math.min(W, H) * 0.012;
    let changes: Partial<DesignElement>;
    if (sx && sy) {
      const by = Math.max(least / Math.max(element.w, element.h), ((element.w + lx * sx) * element.w + (element.h + ly * sy) * element.h) / (element.w ** 2 + element.h ** 2));
      changes = grow(element, by);
    } else changes = sx ? { w: Math.max(least, element.w + lx * sx) } : { h: Math.max(least, element.h + ly * sy) };
    const [gx, gy] = [(((changes.w ?? element.w) - element.w) / 2) * sx, (((changes.h ?? element.h) - element.h) / 2) * sy];
    edit(element.id, { ...changes, x: element.x + gx * cos - gy * sin, y: element.y + gx * sin + gy * cos }, "resize");
  };

  const up = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId);
    if (stroke.current) {
      const made = stroke.current;
      stroke.current = null;
      drawLive();
      // Lines drawn one after another belong to one drawing.
      const drawing = design.elements.find((element) => element.id === selected?.id);
      if (drawing?.kind === "drawing" && drawing.box[0] === W && drawing.box[1] === H && drawing.w === W && !drawing.angle && drawing.x === W / 2 && drawing.y === H / 2) {
        change((now) => ({ ...now, elements: now.elements.map((element) => (element.id === drawing.id && element.kind === "drawing" ? { ...element, strokes: [...element.strokes, made] } : element)) }) as Design);
      } else {
        const id = newElementId();
        studio.add({ id, kind: "drawing", strokes: [made], box: [W, H], x: W / 2, y: H / 2, w: W, h: H, angle: 0, opacity: 1 });
        onDrawn(id);
      }
      return;
    }
    if (gesture.current?.kind === "pinch" || fingers.current.size === 0) gesture.current = null;
    setGuides({});
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      return event.shiftKey ? studio.redo() : studio.undo();
    }
    if (!selected || selected.locked) return;
    const by = (event.shiftKey ? 0.02 : 0.004) * W;
    const steps: Record<string, [number, number]> = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] };
    if (steps[event.key]) edit(selected.id, { x: selected.x + steps[event.key][0], y: selected.y + steps[event.key][1] }, "move");
    else if (event.key === "Delete" || event.key === "Backspace") studio.remove(selected.id);
    else if (event.key === "Escape") select(null);
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") studio.duplicate(selected.id);
    else return;
    event.preventDefault();
  };

  const words = design.elements.flatMap((element) => (element.kind === "text" && !element.hidden ? [element.text] : []));
  const small = selected ? Math.min(selected.w, selected.h) * scale < 46 : false;

  return (
    <div ref={frame} className={cn("relative flex items-center justify-center", className)}>
      <div
        tabIndex={0}
        role="application"
        aria-label={`Your design: ${[...new Set(words)].join(". ")}. Arrow keys move the selected part, Delete removes it.`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={keys}
        className={cn("relative shrink-0 select-none shadow-elevated outline-none focus-visible:ring-4 focus-visible:ring-primary", brush && "cursor-crosshair")}
        style={{ ...size, touchAction: brush || selected ? "none" : "pan-y" }}
      >
        <canvas ref={canvas} className="block h-full w-full" />
        {brush && <canvas ref={sheet} className="pointer-events-none absolute inset-0 h-full w-full" />}
        {guides.x !== undefined && <span className="pointer-events-none absolute inset-y-0 w-px bg-[#ff2e88]" style={{ left: guides.x * scale }} />}
        {guides.y !== undefined && <span className="pointer-events-none absolute inset-x-0 h-px bg-[#ff2e88]" style={{ top: guides.y * scale }} />}
        {selected && !brush && !selected.hidden && (
          <div
            className="pointer-events-none absolute left-0 top-0 border-2 border-[#2f6bff] shadow-[0_0_0_1px_#ffffffb3]"
            style={{ width: selected.w * scale, height: selected.h * scale, transform: `translate(${(selected.x - selected.w / 2) * scale}px, ${(selected.y - selected.h / 2) * scale}px) rotate(${selected.angle}deg)` }}
          >
            {!selected.locked && HANDLES.filter(({ key }) => key.length === 2 || !small).map(({ key, x, y, cursor }) => (
              <span key={key} data-handle={key} className="pointer-events-auto absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center" style={{ left: `${x * 100}%`, top: `${y * 100}%`, cursor }}>
                <span className={cn("block border-2 border-[#2f6bff] bg-white", key.length === 2 ? "h-3.5 w-3.5 rounded-full" : x === 0.5 ? "h-2 w-5 rounded-full" : "h-5 w-2 rounded-full")} />
              </span>
            ))}
            {!selected.locked && (
              <span
                data-handle="turn"
                className="pointer-events-auto absolute left-1/2 flex h-9 w-9 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border-2 border-[#2f6bff] bg-white text-[#2f6bff]"
                // Near the bottom of the page the handle goes above the element, so it can still be reached.
                style={selected.y + selected.h / 2 > H * 0.86 ? (selected.y - selected.h / 2 < H * 0.14 ? { top: "50%", marginTop: -18 } : { top: -54 }) : { bottom: -54 }}
              >
                <RotateCw className="h-4 w-4" />
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
