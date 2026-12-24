"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Shuffle } from "lucide-react";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { METALS, mainColour, mix } from "@/lib/design/colours";
import { cssFamily, FONT_GROUPS, registerFonts } from "@/lib/design/fonts";
import { drawPattern, PATTERNS, patternLabel, type PatternKey } from "@/lib/design/patterns";
import { SHAPES } from "@/lib/design/shapes";
import { formatOf, solid, type Design, type MetalKey, type Paint } from "@/lib/design/types";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const Group = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="space-y-3">
    <div className="flex min-h-10 items-center justify-between gap-3">
      <h3 className="text-lg font-bold">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

/** A part of a panel that stays closed until it is wanted. */
export const More = ({ title, children }: { title: string; children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-t pt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn("flex min-h-12 w-full items-center justify-between rounded-lg text-left text-lg font-bold", FOCUS)}>
        {title}
        <ChevronDown className={cn("h-5 w-5 transition-transform duration-300", open && "rotate-180")} />
      </button>
      {open && <div className="space-y-5 pb-4 pt-2">{children}</div>}
    </section>
  );
};

export const Slider = ({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) => {
  const id = useId();
  return (
    <div>
      <div className="flex justify-between text-sm">
        <Label htmlFor={id}>{label}</Label>
        <span className="tabular-nums text-muted-foreground">{Math.round(value * 100) / 100}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-10 w-full accent-primary" />
    </div>
  );
};

export const Toggle = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <button type="button" aria-pressed={on} onClick={() => onChange(!on)} className={cn("min-h-11 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-300", FOCUS, on ? "bg-foreground text-background" : "bg-secondary hover:bg-flame hover:text-flame-foreground")}>
    {label}
  </button>
);

/** Any colour at all: the browser's colour picker, or a colour code. */
export const ColorField = ({ label, value, onChange, small = false }: { label: string; value: string; onChange: (color: string) => void; small?: boolean }) => {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const plain = value.slice(0, 7);
  return (
    <div className="flex items-center gap-2">
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-border" style={{ background: value }}>
        <input type="color" aria-label={label} title={label} value={plain} onChange={(event) => onChange(event.target.value + value.slice(7))} className="absolute -inset-4 h-20 w-20 cursor-pointer opacity-0" />
      </span>
      {!small && (
        <Input
          aria-label={`${label}, colour code`}
          value={text}
          maxLength={9}
          className="h-11 w-28 font-mono text-sm uppercase"
          onChange={(event) => {
            const next = event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`;
            setText(next);
            if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(next)) onChange(next.toLowerCase());
          }}
        />
      )}
    </div>
  );
};

const COMMON = ["#ffffff", "#0b0b12", "#1023d5", "#fab300", "#e63922", "#008751", "#7b4dff", "#ff5fa2"];
/** The colours already in the design first, so that new things match. */
export const designColours = (design: Design) => {
  const found = new Set<string>();
  const add = (color?: string) => color && /^#[0-9a-f]{6}/i.test(color) && found.add(color.slice(0, 7).toLowerCase());
  add(mainColour(design.background));
  for (const element of design.elements) {
    if (element.kind === "text") add(mainColour(element.paint));
    if (element.kind === "shape" && element.fill) add(mainColour(element.fill));
    if (element.kind === "shape") add(element.stroke?.color);
  }
  return [...found].slice(0, 8);
};
const swatches = (design: Design) => [...new Set([...designColours(design), ...COMMON])].slice(0, 14);

export const ColourChoice = ({ label, design, value, onChange }: { label: string; design: Design; value: string; onChange: (color: string) => void }) => (
  <div role="group" aria-label={label} className="space-y-2">
    <p className="text-sm font-medium">{label}</p>
    <div className="flex flex-wrap items-center gap-2">
      <ColorField label={label} value={value} onChange={onChange} />
      {swatches(design).map((color) => (
        <button key={color} type="button" aria-label={color} aria-pressed={color === value} onClick={() => onChange(color)} style={{ background: color }} className={cn("h-9 w-9 rounded-full border border-foreground/20 transition-transform hover:scale-110", FOCUS, color === value.slice(0, 7) && "ring-2 ring-foreground ring-offset-2 ring-offset-background")} />
      ))}
    </div>
  </div>
);

export const PatternThumb = ({ pattern, base, colors, size = 24, seed = 1, className }: { pattern: PatternKey; base: string; colors: string[]; size?: number; seed?: number; className?: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = colors.join();
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 144, 144);
    drawPattern(ctx, 144, 144, { pattern, base, colors: key.split(","), size: size * 1.6, angle: 0, seed });
  }, [pattern, base, key, size, seed]);
  return <canvas ref={canvas} width={144} height={144} className={className} />;
};

export const PatternGrid = ({ value, base, colors, onChange }: { value: PatternKey | null; base: string; colors: string[]; onChange: (pattern: PatternKey) => void }) => (
  <div role="group" aria-label="Pattern" className="grid max-h-80 grid-cols-4 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-5">
    {PATTERNS.map((pattern) => (
      <button key={pattern} type="button" aria-label={patternLabel(pattern)} title={patternLabel(pattern)} aria-pressed={pattern === value} onClick={() => onChange(pattern)} className={cn("aspect-square overflow-hidden rounded-xl transition-transform hover:scale-105", FOCUS, pattern === value && "ring-4 ring-primary")}>
        <PatternThumb pattern={pattern} base={base} colors={colors} className="h-full w-full" />
      </button>
    ))}
  </div>
);

const KINDS = [{ key: "solid", label: "Colour" }, { key: "gradient", label: "Blend" }, { key: "foil", label: "Metal" }, { key: "pattern", label: "Pattern" }] as const;

/** One colour, a blend, shining metal or a pattern. */
export const PaintPicker = ({ label, design, value, onChange }: { label: string; design: Design; value: Paint; onChange: (paint: Paint) => void }) => {
  const base = mainColour(value).slice(0, 7);
  const near = designColours(design).filter((color) => color !== base);
  const other = near[0] ?? "#fab300";
  const unit = Math.min(formatOf(design.format).width, formatOf(design.format).height);
  const turnInto = (kind: Paint["type"]): Paint =>
    kind === "solid" ? solid(base) : kind === "gradient" ? { type: "gradient", colors: [base, other], angle: 60 } : kind === "foil" ? { type: "foil", metal: "gold" }
      : { type: "pattern", pattern: "ankara", base, colors: [other, near[1] ?? mix(base, "#ffffff", 0.5), near[2] ?? "#ffffff"], size: unit * 0.1, angle: 0, seed: 1 };
  return (
    <div className="space-y-4">
      <Pills label={`${label}: kind`} value={value.type} onChange={(kind) => kind !== value.type && onChange(turnInto(kind))} items={KINDS} />
      {value.type === "solid" && <ColourChoice label={label} design={design} value={value.color} onChange={(color) => onChange(solid(color))} />}
      {value.type === "gradient" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {value.colors.map((color, index) => (
              <ColorField key={index} small label={`Colour ${index + 1}`} value={color} onChange={(next) => onChange({ ...value, colors: value.colors.map((old, place) => (place === index ? next : old)) })} />
            ))}
            {value.colors.length < 5 && <Button size="sm" variant="secondary" onClick={() => onChange({ ...value, colors: [...value.colors, other] })}>Add a colour</Button>}
            {value.colors.length > 2 && <Button size="sm" variant="secondary" onClick={() => onChange({ ...value, colors: value.colors.slice(0, -1) })}>Remove one</Button>}
          </div>
          <Toggle label="From the middle" on={Boolean(value.round)} onChange={(round) => onChange({ ...value, round })} />
          {!value.round && <Slider label="Direction" min={0} max={360} value={value.angle} onChange={(angle) => onChange({ ...value, angle })} />}
        </>
      )}
      {value.type === "foil" && (
        <div className="flex flex-wrap gap-3">
          {(Object.keys(METALS) as MetalKey[]).map((metal) => (
            <button key={metal} type="button" aria-pressed={metal === value.metal} onClick={() => onChange({ type: "foil", metal })} className={cn("h-16 rounded-2xl px-4 text-sm font-bold text-[#1c1206]", FOCUS, metal === value.metal && "ring-4 ring-foreground ring-offset-2 ring-offset-background")} style={{ background: `linear-gradient(118deg, ${METALS[metal].stops.join(",")})` }}>
              {METALS[metal].label}
            </button>
          ))}
        </div>
      )}
      {value.type === "pattern" && (
        <>
          <PatternGrid value={value.pattern} base={value.base || "#ffffff"} colors={value.colors} onChange={(pattern) => onChange({ ...value, pattern })} />
          <div className="flex flex-wrap items-center gap-2">
            <ColorField small label="Behind the pattern" value={value.base || "#ffffff"} onChange={(next) => onChange({ ...value, base: next })} />
            <span className="h-8 w-px bg-border" />
            {value.colors.map((color, index) => (
              <ColorField key={index} small label={`Pattern colour ${index + 1}`} value={color} onChange={(next) => onChange({ ...value, colors: value.colors.map((old, place) => (place === index ? next : old)) })} />
            ))}
            <Button size="sm" variant="secondary" onClick={() => onChange({ ...value, seed: Math.floor(Math.random() * 100_000) })}><Shuffle /> Redraw</Button>
          </div>
          <Slider label="Pattern size" min={unit * 0.025} max={unit * 0.4} value={value.size} onChange={(size) => onChange({ ...value, size })} />
          <Slider label="Turn" min={0} max={180} value={value.angle} onChange={(angle) => onChange({ ...value, angle })} />
        </>
      )}
    </div>
  );
};

/** Every typeface, each written in itself. The browser fetches only those that are scrolled into view. */
export const FontPicker = ({ value, sample, onChange }: { value: string; sample: string; onChange: (font: string) => void }) => {
  const [group, setGroup] = useState<string>(() => FONT_GROUPS.find((item) => (item.fonts as readonly string[]).includes(value))?.label ?? "Strong");
  useEffect(registerFonts, []);
  const fonts = FONT_GROUPS.find((item) => item.label === group)!.fonts;
  return (
    <div className="space-y-3">
      <Pills label="Kind of font" value={group} onChange={setGroup} items={FONT_GROUPS.map(({ label }) => ({ key: label, label }))} />
      <div role="group" aria-label="Font" className="max-h-72 space-y-1 overflow-y-auto overscroll-contain rounded-2xl bg-secondary p-2">
        {fonts.map((font) => (
          <button key={font} type="button" aria-label={font} aria-pressed={font === value} onClick={() => onChange(font)} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 3.5rem" }} className={cn("flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-4 text-left", FOCUS, font === value ? "bg-foreground text-background" : "hover:bg-background")}>
            <span className="truncate py-1 text-2xl" style={{ fontFamily: cssFamily(font) }}>{sample.trim().slice(0, 24) || font}</span>
            <span className="shrink-0 text-xs opacity-70">{font}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const ShapeIcon = ({ shape, className }: { shape: string; className?: string }) => {
  const { d, ratio = 1 } = SHAPES[shape];
  const [w, h] = ratio >= 1 ? [100, Math.max(100 / ratio, 3)] : [100 * ratio, 100];
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <path d={d} fill="currentColor" transform={`translate(${(100 - w) / 2} ${(100 - h) / 2}) scale(${w / 100} ${h / 100})`} />
    </svg>
  );
};
