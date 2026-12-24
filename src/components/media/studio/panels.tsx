"use client";

import { useDeferredValue, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, Lock, LockOpen, Pipette, Plus, Search, Shuffle, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { ColorField, Group, More, PaintPicker, ShapeIcon, Slider, Toggle } from "@/components/media/studio/controls";
import type { Brush } from "@/components/media/studio/Stage";
import type { Working } from "@/components/media/studio/useStudio";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { coloursOf } from "@/lib/design/board";
import { mainColour, PALETTES, readable, schemeOf, SCHEMES } from "@/lib/design/colours";
import { cssFamily, FONT_PAIRS, registerFonts, weightsOf } from "@/lib/design/fonts";
import { coloursFrom } from "@/lib/design/pictures";
import { sizeOf } from "@/lib/design/render";
import { SHAPE_GROUPS, SHAPES } from "@/lib/design/shapes";
import { formatOf, newElementId, NORMAL_LOOK, solid, type BrushKey, type DesignElement, type TextElement, type WordKey } from "@/lib/design/types";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary";

const FIELDS: { key: WordKey; label: string; rows?: number; max: number }[] = [
  { key: "kicker", label: "Small line on top", max: 90 },
  { key: "headline", label: "Main words", rows: 3, max: 400 },
  { key: "detail", label: "Details", rows: 3, max: 400 },
  { key: "when", label: "Day and time", max: 100 },
  { key: "where", label: "Place", max: 120 },
  { key: "name", label: "Name (speaker or who it is from)", max: 100 },
  { key: "footer", label: "Bottom line", max: 120 },
];

export const WordsPanel = ({ studio }: { studio: Working }) => {
  const { design, rework, add } = studio;
  const { width: W, height: H } = formatOf(design.format);
  const { recipe } = design;
  const ink = readable(mainColour(design.background).slice(0, 7), ["#ffffff", "#0b0b12"]);
  const addText = (text: string, font: string, weight: number, size: number, more: Partial<TextElement> = {}) =>
    add({ id: newElementId(), kind: "text", text, font, weight, size: Math.min(W, H) * size, x: W / 2, y: H / 2, w: W * 0.7, h: Math.min(W, H) * size * 1.3, angle: 0, opacity: 1, paint: solid(ink), align: "center", valign: "middle", spacing: 0, leading: 1.1, ...more });
  const { display, body, script } = FONT_PAIRS[recipe.fonts];
  return (
    <div className="space-y-8">
      <Group title="Words">
        {FIELDS.map(({ key, label, rows, max }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`studio-${key}`}>{label}</Label>
            {rows ? (
              <Textarea id={`studio-${key}`} rows={rows} maxLength={max} value={design.words[key]} onChange={(event) => void rework({ words: { ...design.words, [key]: event.target.value } }, `word-${key}`)} />
            ) : (
              <Input id={`studio-${key}`} maxLength={max} value={design.words[key]} onChange={(event) => void rework({ words: { ...design.words, [key]: event.target.value } }, `word-${key}`)} />
            )}
          </div>
        ))}
        <Toggle label="Show the YBFI logo" on={design.showLogo} onChange={(showLogo) => void rework({ showLogo })} />
      </Group>
      <Group title="Add more words">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-16 text-2xl" style={{ fontFamily: cssFamily(display.font), fontWeight: display.weight }} onClick={() => addText("Heading", display.font, display.weight, 0.12, { fit: true })}>Heading</Button>
          <Button variant="secondary" className="h-16 text-base" style={{ fontFamily: cssFamily(body.font) }} onClick={() => addText("Write something here", body.font, 400, 0.045)}>Small words</Button>
          <Button variant="secondary" className="h-16 text-2xl" style={{ fontFamily: cssFamily(script.font), fontWeight: script.weight }} onClick={() => addText("With love", script.font, script.weight, 0.11)}>Handwritten</Button>
          <Button variant="secondary" className="h-16 text-base font-bold" onClick={() => addText("BENT AROUND A CURVE", body.font, 700, 0.05, { curve: 45, spacing: 0.08, h: Math.min(W, H) * 0.26 })}>Curved</Button>
        </div>
      </Group>
      <More title="Fonts for the whole design">
        <PairPicker value={recipe.fonts} sample={design.words.headline} onChange={(fonts) => void rework({ recipe: { ...recipe, fonts } })} />
        <p className="text-sm text-muted-foreground">Tap any words in the design to give them a font of their own.</p>
      </More>
    </div>
  );
};

const PairPicker = ({ value, sample, onChange }: { value: number; sample: string; onChange: (fonts: number) => void }) => {
  registerFonts();
  return (
    <div role="group" aria-label="Fonts that go together" className="max-h-96 space-y-1 overflow-y-auto overscroll-contain rounded-2xl bg-secondary p-2">
      {FONT_PAIRS.map(({ display, body }, index) => (
        <button key={index} type="button" aria-pressed={index === value} onClick={() => onChange(index)} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 5rem" }} className={cn("block min-h-20 w-full rounded-xl px-4 py-2 text-left", FOCUS, index === value ? "bg-foreground text-background" : "hover:bg-background")}>
          <span className="block truncate text-2xl" style={{ fontFamily: cssFamily(display.font), fontWeight: weightsOf(display.font).includes(display.weight) ? display.weight : 400, textTransform: display.caps ? "uppercase" : undefined }}>{sample.slice(0, 26) || display.font}</span>
          <span className="block truncate text-sm opacity-80" style={{ fontFamily: cssFamily(body.font) }}>{display.font} with {body.font}</span>
        </button>
      ))}
    </div>
  );
};

const COLOUR_NAMES = ["Dark", "Main", "Accent", "Second", "Light"];

export const ColoursPanel = ({ studio }: { studio: Working }) => {
  const { design, rework, change, pictures } = studio;
  const { recipe } = design;
  const colors = coloursOf(recipe);
  const photo = design.photos.map((key) => pictures.get(key)).find(Boolean);
  const custom = (next: string[], name = "") => void rework({ recipe: { ...recipe, colors: next } }, name);
  return (
    <div className="space-y-8">
      <Group title="Colour sets" action={<Button size="sm" onClick={() => void rework({ recipe: { ...recipe, colors: undefined, palette: Math.floor(Math.random() * PALETTES.length), scheme: Math.floor(Math.random() * SCHEMES) } })}><Shuffle /> Surprise me</Button>}>
        <div role="group" aria-label="Colour set" className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-4">
          {PALETTES.map((palette, index) => {
            const on = !recipe.colors && index === recipe.palette;
            return (
              <button key={palette.name} type="button" aria-pressed={on} onClick={() => void rework({ recipe: { ...recipe, colors: undefined, palette: index } })} className={cn("overflow-hidden rounded-xl bg-secondary text-left transition-transform hover:scale-[1.03]", FOCUS, on && "ring-4 ring-primary")}>
                <span className="flex h-11">{palette.colors.map((color) => <span key={color} className="flex-1" style={{ background: color }} />)}</span>
                <span className="block truncate px-2 py-1.5 text-xs font-semibold">{palette.name}</span>
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Which colour leads">
        <div className="flex gap-3">
          {Array.from({ length: SCHEMES }, (_, scheme) => {
            const { bg, accent, ink } = schemeOf(colors, scheme);
            return (
              <button key={scheme} type="button" aria-label={`Way ${scheme + 1}`} aria-pressed={scheme === recipe.scheme} onClick={() => void rework({ recipe: { ...recipe, scheme } })} style={{ background: bg, color: ink }} className={cn("flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl border text-xl font-extrabold", FOCUS, scheme === recipe.scheme && "ring-4 ring-primary ring-offset-2 ring-offset-background")}>
                Aa <span className="h-4 w-4 rounded-full" style={{ background: accent }} />
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Your own colours" action={photo && <Button size="sm" variant="secondary" onClick={() => custom(coloursFrom(photo))}><Pipette /> Take from my photo</Button>}>
        <div className="flex flex-wrap gap-4">
          {colors.map((color, index) => (
            <div key={index} className="space-y-1 text-center text-xs font-medium">
              <ColorField small label={COLOUR_NAMES[index]} value={color} onChange={(next) => custom(colors.map((old, place) => (place === index ? next : old)), "colours")} />
              {COLOUR_NAMES[index]}
            </div>
          ))}
        </div>
      </Group>
      <Group title="Background" action={design.ownBackground && <Button size="sm" variant="secondary" onClick={() => { change((now) => ({ ...now, ownBackground: false })); void rework({}); }}>Put it back</Button>}>
        <PaintPicker label="Background" design={design} value={design.background} onChange={(background) => change((now) => ({ ...now, background, ownBackground: true }), "background")} />
      </Group>
    </div>
  );
};

const SITE_PHOTOS = ["youth-outdoor-1", "youth-outdoor-2", "youth-outdoor-3", "youth-indoor-1", "speaker", "mentoring", "prayer"].map((name) => `/images/gallery/${name}.jpg`);

export const PhotosPanel = ({ studio }: { studio: Working }) => {
  const { design, selected, pictures, rework, add, edit, addPicture, fetchPictures, select } = studio;
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { data: gallery = [] } = useQuery({ queryKey: ["gallery"], queryFn: () => unwrap(api.get<{ id: string; image_url: string; title: string | null }[]>("gallery_images")) });
  const slots = design.elements.filter((element) => element.kind === "photo" && element.part?.startsWith("photo-") && !element.hidden);
  const holder = selected?.kind === "photo" && selected.part !== "logo" ? selected : null;

  /** Into the chosen place, or the next empty one, or else on top of the design. */
  const use = async (keys: string[], loose = false) => {
    await fetchPictures(keys);
    const { width: W, height: H } = formatOf(design.format);
    let photos = [...design.photos];
    const left = [...keys];
    if (holder && !loose) {
      const key = left.shift()!;
      if (holder.part) photos[Number(holder.part.slice(6))] = key;
      else edit(holder.id, { asset: key });
    }
    if (!loose) while (left.length && slots.some((slot) => !photos[Number(slot.part!.slice(6))])) photos[Number(slots.find((slot) => !photos[Number(slot.part!.slice(6))])!.part!.slice(6))] = left.shift()!;
    photos = Array.from(photos, (key) => key ?? "");
    if (photos.join() !== design.photos.join()) await rework({ photos });
    left.forEach((key, index) => {
      const picture = pictures.get(key);
      if (!picture) return;
      const [w, h] = sizeOf(picture);
      const scale = Math.min((W * 0.6) / w, (H * 0.5) / h);
      const shift = index * Math.min(W, H) * 0.05;
      add({ id: newElementId(), kind: "photo", asset: key, shape: "rect", zoom: 1, focusX: 0.5, focusY: 0.5, ...NORMAL_LOOK, x: W / 2 + shift, y: H / 2 + shift, w: w * scale, h: h * scale, angle: 0, opacity: 1 });
    });
    if (!slots.length && !loose && !holder) toast("The photo is on top of the design. Pick a design with a photo to give it a place of its own.");
  };
  const choose = async (files: FileList | null, loose = false) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const keys: string[] = [];
      for (const file of Array.from(files).slice(0, 8)) keys.push(await addPicture(file));
      await use(keys, loose);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const site = [...gallery.map((item) => item.image_url), ...SITE_PHOTOS];

  return (
    <div className="space-y-8">
      <Group title="Your photos">
        <label className={cn("flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-foreground/30 p-4 text-center transition-colors hover:border-primary has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-primary", busy && "pointer-events-none opacity-60")}>
          <span className="text-lg font-bold">{busy ? "Opening..." : "Add photos"}</span>
          <span className="text-sm text-muted-foreground">They stay on your device and are not uploaded.</span>
          <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(event) => void choose(event.target.files)} />
        </label>
        {slots.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="w-full text-sm">This design has {slots.length === 1 ? "one place for a photo" : `${slots.length} places for photos`}. Tap one to change it.</p>
            {slots.map((slot, index) => (
              <Toggle key={slot.id} label={`Photo ${index + 1}${slot.kind === "photo" && slot.asset ? "" : ", empty"}`} on={selected?.id === slot.id} onChange={() => select(slot.id)} />
            ))}
          </div>
        )}
      </Group>
      <Group title="YBFI photos">
        <div className="grid max-h-96 grid-cols-3 gap-2 overflow-y-auto overscroll-contain p-1">
          {site.map((src, index) => (
            <button key={`${src}-${index}`} type="button" aria-label={gallery[index]?.title ?? `YBFI photo ${index + 1}`} onClick={() => void use([src])} className={cn("aspect-square overflow-hidden rounded-xl bg-secondary", FOCUS)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the design needs the same file */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-110" />
            </button>
          ))}
        </div>
      </Group>
    </div>
  );
};

type Icons = Record<string, [path: string, words: string]>;

export const ShapesPanel = ({ studio }: { studio: Working }) => {
  const { design, add } = studio;
  const { width: W, height: H } = formatOf(design.format);
  const [search, setSearch] = useState("");
  const wanted = useDeferredValue(search.trim().toLowerCase());
  const { data: icons, isError } = useQuery({
    queryKey: ["studio-icons"],
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetch("/studio/icons.json");
      if (!response.ok) throw new Error("The drawings could not be loaded.");
      return response.json() as Promise<Icons>;
    },
  });
  const accent = schemeOf(coloursOf(design.recipe), design.recipe.scheme).accent;
  const common = { x: W / 2, y: H / 2, angle: 0, opacity: 1 };
  const addShape = (shape: string) => {
    const ratio = SHAPES[shape].ratio ?? 1;
    const side = Math.min(W, H) * (SHAPES[shape].group === "Frames" ? 0.8 : 0.34);
    const [w, h] = ratio > 1 ? [side * Math.min(2, Math.max(1, ratio / 1.6)), 0] : [side * ratio, side];
    add({ ...common, id: newElementId(), kind: "shape", shape, w, h: h || w / ratio, fill: solid(accent), stroke: null });
  };
  const addIcon = (d: string) => add({ ...common, id: newElementId(), kind: "shape", shape: "", path: { d, box: 24 }, w: Math.min(W, H) * 0.26, h: Math.min(W, H) * 0.26, fill: null, stroke: { color: accent, width: Math.min(W, H) * 0.018 } });
  const entries = icons ? Object.entries(icons) : [];
  const found = wanted ? entries.filter(([name, [, words]]) => `${name.replaceAll("-", " ")} ${words}`.includes(wanted)) : entries;

  return (
    <div className="space-y-8">
      <Group title="Find a drawing">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Find a drawing" placeholder="Try music, phone, bird or map" value={search} onChange={(event) => setSearch(event.target.value)} className="h-12 pl-12" />
        </div>
        {isError ? <p>The drawings could not be loaded. Please check your connection.</p> : (
          <div role="group" aria-label="Drawings" className="grid max-h-60 grid-cols-6 gap-1 overflow-y-auto overscroll-contain rounded-2xl bg-secondary p-2 sm:grid-cols-8">
            {found.slice(0, 240).map(([name, [d]]) => (
              <button key={name} type="button" aria-label={name.replaceAll("-", " ")} title={name.replaceAll("-", " ")} onClick={() => addIcon(d)} className={cn("flex aspect-square items-center justify-center rounded-lg transition-colors hover:bg-flame hover:text-flame-foreground", FOCUS)}>
                <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
              </button>
            ))}
          </div>
        )}
        {icons && <p className="text-sm text-muted-foreground">{found.length ? `${found.length.toLocaleString("en")} drawings${found.length > 240 ? ". Search to see the rest." : ""}` : "Nothing found. Try another word, in English."}</p>}
      </Group>
      {SHAPE_GROUPS.map((group) => (
        <Group key={group} title={group}>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {Object.entries(SHAPES).filter(([, shape]) => shape.group === group).map(([key, shape]) => (
              <button key={key} type="button" aria-label={shape.label} title={shape.label} onClick={() => addShape(key)} className={cn("flex aspect-square items-center justify-center rounded-xl bg-secondary p-2.5 transition-colors hover:bg-flame hover:text-flame-foreground", FOCUS)}>
                <ShapeIcon shape={key} className="h-full w-full" />
              </button>
            ))}
          </div>
        </Group>
      ))}
    </div>
  );
};

const BRUSHES: { key: BrushKey; label: string }[] = [
  { key: "brush", label: "Paint brush" }, { key: "pen", label: "Pen" }, { key: "marker", label: "Marker" }, { key: "neon", label: "Neon" }, { key: "dots", label: "Dots" }, { key: "dashes", label: "Dashes" },
  { key: "stars", label: "Stars" }, { key: "leaves", label: "Leaves" }, { key: "petals", label: "Flowers" }, { key: "hearts", label: "Hearts" }, { key: "flames", label: "Flames" }, { key: "crosses", label: "Crosses" },
];

export const DrawPanel = ({ studio, brush, setBrush }: { studio: Working; brush: Brush; setBrush: (brush: Brush) => void }) => {
  const { design, selected, select, change } = studio;
  const set = (changes: Partial<Brush>) => setBrush({ ...brush, ...changes });
  const drawing = selected?.kind === "drawing" ? selected : null;
  return (
    <div className="space-y-8">
      <Group title="Draw on your design" action={drawing && (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => drawing.strokes.length > 1 ? change((now) => ({ ...now, elements: now.elements.map((element) => (element.id === drawing.id && element.kind === "drawing" ? { ...element, strokes: element.strokes.slice(0, -1) } : element)) })) : studio.remove(drawing.id)}><Undo2 /> Last line</Button>
          <Button size="sm" variant="secondary" onClick={() => select(null)}><Plus /> New drawing</Button>
        </div>
      )}>
        <p className="text-sm text-muted-foreground">Use your finger or mouse on the design.</p>
        <Pills label="Brush" value={brush.brush} onChange={(key) => set({ brush: key })} items={BRUSHES} />
      </Group>
      <Group title="Colour and size">
        <div className="flex flex-wrap items-center gap-2">
          <ColorField label="Brush colour" value={brush.color} onChange={(color) => set({ color })} />
          {coloursOf(design.recipe).map((color) => (
            <button key={color} type="button" aria-label={color} aria-pressed={color === brush.color} onClick={() => set({ color })} style={{ background: color }} className={cn("h-9 w-9 rounded-full border border-foreground/20", FOCUS, color === brush.color && "ring-2 ring-foreground ring-offset-2 ring-offset-background")} />
          ))}
        </div>
        <Slider label="Thickness" min={0.2} max={12} step={0.1} value={brush.width * 100} onChange={(width) => set({ width: width / 100 })} />
      </Group>
      <Group title="Make a pattern">
        <p className="text-sm text-muted-foreground">Draw one line and it repeats, around the middle or all over the page.</p>
        <Pills label="Around the middle" value={String(brush.petals)} onChange={(petals) => set({ petals: Number(petals), ...(petals === "1" ? {} : { repeats: 0 }) })} items={[1, 3, 4, 6, 8, 12, 16].map((count) => ({ key: String(count), label: count === 1 ? "Once" : `${count} times` }))} />
        <Toggle label="Mirror each line" on={brush.mirror} onChange={(mirror) => set({ mirror })} />
        <Slider label="Repeat across the page (0 is off)" min={0} max={12} value={brush.repeats} onChange={(repeats) => set({ repeats: repeats === 1 ? 2 : repeats, ...(repeats ? { petals: 1 } : {}) })} />
      </Group>
    </div>
  );
};

export const nameOf = (element: DesignElement) =>
  element.kind === "text" ? element.text.trim().slice(0, 40) || "Empty words" : element.kind === "photo" ? (element.part === "logo" ? "YBFI logo" : "Photo") : element.kind === "drawing" ? "Drawing" : (SHAPES[element.shape]?.label ?? "Drawing");

export const LayersPanel = ({ studio, onEdit }: { studio: Working; onEdit: () => void }) => {
  const { design, selected, select, edit, move, remove, change } = studio;
  const isHidden = (element: DesignElement) => element.hidden || (element.kind === "text" && !element.text.trim());
  return (
    <Group title="Everything in this design">
      <p className="text-sm text-muted-foreground">The top of the list lies in front.</p>
      <ul className="space-y-1.5">
        {[...design.elements].reverse().map((element) => (
          <li key={element.id} className={cn("flex items-center gap-1 rounded-xl pl-4", selected?.id === element.id ? "bg-foreground text-background" : "bg-secondary")}>
            <button type="button" onClick={() => { select(element.id); onEdit(); }} className={cn("min-h-12 min-w-0 flex-1 truncate rounded-lg text-left font-medium", FOCUS, isHidden(element) && "opacity-50")}>{nameOf(element)}</button>
            {([
              [element.hidden ? "Show" : "Hide", element.hidden ? EyeOff : Eye, () => edit(element.id, { hidden: !element.hidden })],
              [element.locked ? "Unlock" : "Lock", element.locked ? Lock : LockOpen, () => edit(element.id, { locked: !element.locked })],
              ["Bring forward", ArrowUp, () => move(element.id, "up")],
              ["Send back", ArrowDown, () => move(element.id, "down")],
              ...(element.part ? [] : [["Delete", Trash2, () => remove(element.id)] as const]),
            ] as const).map(([label, Icon, act]) => (
              <button key={label} type="button" aria-label={`${label}: ${nameOf(element)}`} title={label} onClick={act} className={cn("flex h-11 w-9 shrink-0 items-center justify-center rounded-lg hover:text-flame", FOCUS)}><Icon className="h-4 w-4" /></button>
            ))}
          </li>
        ))}
      </ul>
      {design.elements.some((element) => element.touched) && (
        <Button variant="secondary" onClick={() => { change((now) => ({ ...now, ownBackground: false, elements: now.elements.map((element) => (element.part ? { ...element, touched: false, hidden: false } : element)) })); void studio.rework({}); }}>Put the layout back</Button>
      )}
    </Group>
  );
};
