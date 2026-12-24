"use client";

import { useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, FlipHorizontal2, Lock, LockOpen, Scissors, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ColourChoice, FontPicker, Group, More, PaintPicker, ShapeIcon, Slider, Toggle } from "@/components/media/studio/controls";
import { nameOf } from "@/components/media/studio/panels";
import type { Working } from "@/components/media/studio/useStudio";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { nearestWeight, weightsOf } from "@/lib/design/fonts";
import { cutOut } from "@/lib/design/pictures";
import { textBox } from "@/lib/design/render";
import { PHOTO_SHAPES, SHAPES } from "@/lib/design/shapes";
import { formatOf, solid, type DesignElement, type FilterKey, type PhotoElement, type ShapeElement, type TextElement } from "@/lib/design/types";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary";
const DARK = "#0b0b12";

type Props<Element extends DesignElement> = { studio: Working; element: Element; set: (changes: Partial<Element>, name?: string) => void; unit: number };

const TextTools = ({ studio, element, set, unit }: Props<TextElement>) => {
  const { design } = studio;
  const weights = weightsOf(element.font);
  const { size } = textBox(element);
  // Words from a field are changed there, so every place that shows them follows.
  const write = (text: string) => (element.word && element.part ? void studio.rework({ words: { ...design.words, [element.word]: text } }, `word-${element.word}`) : set({ text }, "text"));
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="studio-text">Words</Label>
        <Textarea id="studio-text" rows={2} maxLength={600} value={element.text} onChange={(event) => write(event.target.value)} />
      </div>
      <Slider label="Size" min={unit * 0.01} max={unit * 0.6} value={size} onChange={(next) => set({ size: next, fit: false }, "size")} />
      <div className="flex flex-wrap gap-2">
        <Pills label="Line up" value={element.align} onChange={(align) => set({ align })} items={[{ key: "left", label: "Left" }, { key: "center", label: "Middle" }, { key: "right", label: "Right" }]} />
        <Toggle label="CAPITALS" on={Boolean(element.caps)} onChange={(caps) => set({ caps })} />
        {weights.length > 1 && <Pills label="Thickness" value={String(nearestWeight(element.font, element.weight))} onChange={(weight) => set({ weight: Number(weight) })} items={weights.map((weight) => ({ key: String(weight), label: weight >= 800 ? "Heavy" : weight >= 600 ? "Bold" : "Normal" }))} />}
      </div>
      <Group title="Colour"><PaintPicker label="Letters" design={design} value={element.paint} onChange={(paint) => set({ paint }, "paint")} /></Group>
      <Group title="Font"><FontPicker value={element.font} sample={element.text} onChange={(font) => set({ font, weight: nearestWeight(font, element.weight) })} /></Group>
      <Group title="Effects">
        <div className="flex flex-wrap gap-2">
          <Toggle label="Raised" on={Boolean(element.lift)} onChange={(on) => set({ lift: on ? { color: "#0b0b12", depth: 25 } : undefined })} />
          <Toggle label="Outline" on={Boolean(element.outline && !element.outline.hollow)} onChange={(on) => set({ outline: on ? { color: DARK, width: 25 } : undefined })} />
          <Toggle label="Hollow" on={Boolean(element.outline?.hollow)} onChange={(on) => set({ outline: on ? { color: element.paint.type === "solid" ? element.paint.color : DARK, width: 12, hollow: true } : undefined })} />
          <Toggle label="Label behind" on={Boolean(element.label)} onChange={(on) => set({ label: on ? { color: "#fab300", round: 30 } : undefined })} />
        </div>
        {element.lift && <><ColourChoice label="Raised colour" design={design} value={element.lift.color} onChange={(color) => set({ lift: { ...element.lift!, color } }, "lift")} /><Slider label="How high" min={2} max={100} value={element.lift.depth} onChange={(depth) => set({ lift: { ...element.lift!, depth } }, "lift")} /></>}
        {element.outline && <><ColourChoice label="Outline colour" design={design} value={element.outline.color} onChange={(color) => set({ outline: { ...element.outline!, color } }, "outline")} /><Slider label="Outline thickness" min={2} max={100} value={element.outline.width} onChange={(width) => set({ outline: { ...element.outline!, width } }, "outline")} /></>}
        {element.label && <><ColourChoice label="Label colour" design={design} value={element.label.color} onChange={(color) => set({ label: { ...element.label!, color } }, "label")} /><Slider label="Round corners" min={0} max={100} value={element.label.round} onChange={(round) => set({ label: { ...element.label!, round } }, "label")} /></>}
        <Slider label="Bend" min={-100} max={100} value={element.curve ?? 0} onChange={(curve) => set({ curve: Math.abs(curve) < 4 ? 0 : curve }, "curve")} />
        <Slider label="Space between letters" min={-0.1} max={0.6} step={0.01} value={element.spacing} onChange={(spacing) => set({ spacing }, "spacing")} />
        <Slider label="Space between lines" min={0.7} max={2.2} step={0.01} value={element.leading} onChange={(leading) => set({ leading }, "leading")} />
      </Group>
    </>
  );
};

const FILTERS: { key: FilterKey; label: string }[] = [{ key: "none", label: "Original" }, { key: "vivid", label: "Vivid" }, { key: "warm", label: "Warm" }, { key: "cool", label: "Cool" }, { key: "faded", label: "Faded" }, { key: "mono", label: "Black and white" }, { key: "sepia", label: "Old photo" }, { key: "duo", label: "Two colours" }];

const PhotoTools = ({ studio, element, set, unit }: Props<PhotoElement>) => {
  const { design, pictures, addPicture } = studio;
  const [busy, setBusy] = useState(false);
  const [strength, setStrength] = useState(40);
  const input = useRef<HTMLInputElement>(null);
  const picture = element.asset ? pictures.get(element.asset) : undefined;
  const work = async (make: () => Promise<Blob>) => {
    setBusy(true);
    try {
      // Lets the button show that it is busy before the work starts.
      await new Promise((resolve) => setTimeout(resolve, 30));
      set({ asset: await addPicture(await make()) });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => input.current?.click()}>{busy ? "Working..." : picture ? "Change the photo" : "Add a photo"}</Button>
        <input ref={input} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void work(async () => file); }} />
        {picture && <Button variant="secondary" onClick={() => set({ flip: !element.flip })}><FlipHorizontal2 /> Flip</Button>}
      </div>
      <Group title="Cut into a shape">
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
          {PHOTO_SHAPES.map((shape) => (
            <button key={shape} type="button" aria-label={SHAPES[shape].label} title={SHAPES[shape].label} aria-pressed={shape === element.shape} onClick={() => set({ shape })} className={cn("flex aspect-square items-center justify-center rounded-xl p-2 transition-colors", FOCUS, shape === element.shape ? "bg-foreground text-background" : "bg-secondary hover:bg-flame hover:text-flame-foreground")}>
              <ShapeIcon shape={shape} className="h-full w-full" />
            </button>
          ))}
        </div>
        {element.shape === "rect" && <Slider label="Round corners" min={0} max={Math.min(element.w, element.h) / 2} value={element.radius ?? 0} onChange={(radius) => set({ radius }, "radius")} />}
      </Group>
      {picture && (
        <>
          <Group title="Place the photo">
            <Slider label="Zoom" min={1} max={5} step={0.01} value={element.zoom} onChange={(zoom) => set({ zoom }, "zoom")} />
            <Slider label="Left and right" min={0} max={1} step={0.01} value={element.focusX} onChange={(focusX) => set({ focusX }, "focusX")} />
            <Slider label="Up and down" min={0} max={1} step={0.01} value={element.focusY} onChange={(focusY) => set({ focusY }, "focusY")} />
          </Group>
          <Group title="Look">
            <Pills label="Filter" value={element.filter} onChange={(filter) => set({ filter, ...(filter === "duo" && !element.duo ? { duo: ["#0a0d24", "#ffffff"] } : {}) })} items={FILTERS} />
            {element.filter === "duo" && ([0, 1] as const).map((place) => (
              <ColourChoice key={place} label={place ? "Light parts" : "Dark parts"} design={design} value={element.duo?.[place] ?? "#ffffff"} onChange={(color) => { const duo: [string, string] = [...(element.duo ?? ["#0a0d24", "#ffffff"])]; duo[place] = color; set({ duo }, "duo"); }} />
            ))}
            {([["brightness", "Brightness"], ["contrast", "Contrast"], ["colour", "Colour strength"], ["warmth", "Warmth"]] as const).map(([key, label]) => (
              <Slider key={key} label={label} min={-100} max={100} value={element[key]} onChange={(value) => set({ [key]: Math.abs(value) < 4 ? 0 : value }, key)} />
            ))}
          </Group>
          <More title="Remove a plain background">
            <p className="text-sm text-muted-foreground">Works best when the person stands in front of one colour, such as a white wall. Undo brings the photo back.</p>
            <Slider label="Strength" min={5} max={120} value={strength} onChange={setStrength} />
            <Button disabled={busy} variant="secondary" onClick={() => void work(() => cutOut(picture, strength))}><Scissors /> {busy ? "Working..." : "Remove the background"}</Button>
          </More>
        </>
      )}
      <More title="Border">
        <Slider label="Border thickness" min={0} max={unit * 0.05} step={0.5} value={element.border?.width ?? 0} onChange={(width) => set({ border: width ? { color: element.border?.color ?? "#ffffff", width } : undefined }, "border")} />
        {element.border && <ColourChoice label="Border colour" design={design} value={element.border.color} onChange={(color) => set({ border: { ...element.border!, color } }, "border")} />}
      </More>
    </>
  );
};

const ShapeTools = ({ studio, element, set, unit }: Props<ShapeElement>) => {
  const { design } = studio;
  const line = element.stroke;
  return (
    <>
      <Group title="Fill" action={<Toggle label="Filled" on={Boolean(element.fill)} onChange={(on) => set({ fill: on ? solid(line?.color ?? "#1023d5") : null, stroke: on ? line : (line ?? { color: "#1023d5", width: unit * 0.01 }) })} />}>
        {element.fill && <PaintPicker label="Fill" design={design} value={element.fill} onChange={(fill) => set({ fill }, "fill")} />}
      </Group>
      <Group title="Line around it">
        <Slider label="Thickness" min={0} max={unit * 0.06} step={0.5} value={line?.width ?? 0} onChange={(width) => set({ stroke: width ? { ...(line ?? { color: "#0b0b12" }), width } : null }, "stroke")} />
        {line && (
          <>
            <ColourChoice label="Line colour" design={design} value={line.color} onChange={(color) => set({ stroke: { ...line, color } }, "stroke")} />
            <Pills label="Line style" value={line.dash ?? "solid"} onChange={(dash) => set({ stroke: { ...line, dash: dash === "solid" ? undefined : dash } })} items={[{ key: "solid", label: "Plain" }, { key: "dashes", label: "Dashes" }, { key: "dots", label: "Dots" }]} />
          </>
        )}
        {element.shape === "rect" && <Slider label="Round corners" min={0} max={Math.min(element.w, element.h) / 2} value={element.radius ?? 0} onChange={(radius) => set({ radius }, "radius")} />}
      </Group>
    </>
  );
};

/** Everything that can be changed about the selected part. */
export const EditPanel = ({ studio, onClose }: { studio: Working; onClose: () => void }) => {
  const { design, selected, edit, duplicate, move, remove } = studio;
  if (!selected) return null;
  const { width: W, height: H } = formatOf(design.format);
  const unit = Math.min(W, H);
  const set = (changes: object, name = "") => edit(selected.id, changes as Record<string, unknown>, name);
  const shadow = selected.shadow;
  const tools = { studio, set, unit };
  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 truncate text-xl font-bold">{nameOf(selected)}</h3>
        <Button onClick={onClose}>Done</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {([["Copy", Copy, () => duplicate(selected.id)], ["Forward", ArrowUp, () => move(selected.id, "up")], ["Back", ArrowDown, () => move(selected.id, "down")], [selected.locked ? "Unlock" : "Lock", selected.locked ? Lock : LockOpen, () => set({ locked: !selected.locked })], ["Delete", Trash2, () => remove(selected.id)]] as const).map(([label, Icon, act]) => (
          <Button key={label} size="sm" variant="secondary" onClick={act}><Icon /> {label}</Button>
        ))}
      </div>
      {selected.kind === "text" && <TextTools key={selected.id} {...tools} element={selected} />}
      {selected.kind === "photo" && <PhotoTools key={selected.id} {...tools} element={selected} />}
      {selected.kind === "shape" && <ShapeTools key={selected.id} {...tools} element={selected} />}
      <More title="Shadow, place and turn">
        <Toggle label="Shadow" on={Boolean(shadow)} onChange={(on) => set({ shadow: on ? { color: "#00000080", blur: unit * 0.03, x: 0, y: unit * 0.012 } : undefined })} />
        {shadow && (
          <>
            <ColourChoice label="Shadow colour" design={design} value={shadow.color} onChange={(color) => set({ shadow: { ...shadow, color: color.length === 7 ? `${color}99` : color } }, "shadow")} />
            <Slider label="Softness" min={0} max={unit * 0.12} value={shadow.blur} onChange={(blur) => set({ shadow: { ...shadow, blur } }, "shadow")} />
            <Slider label="Shadow to the side" min={-unit * 0.06} max={unit * 0.06} value={shadow.x} onChange={(x) => set({ shadow: { ...shadow, x } }, "shadow")} />
            <Slider label="Shadow down" min={-unit * 0.06} max={unit * 0.06} value={shadow.y} onChange={(y) => set({ shadow: { ...shadow, y } }, "shadow")} />
          </>
        )}
        <Slider label="See-through" min={0} max={95} value={Math.round((1 - selected.opacity) * 100)} onChange={(value) => set({ opacity: 1 - value / 100 }, "opacity")} />
        <Slider label="Turn" min={-180} max={180} value={selected.angle} onChange={(angle) => set({ angle }, "turn")} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => set({ x: selected.w / 2 + unit * 0.07 })}><AlignLeft /> Left</Button>
          <Button size="sm" variant="secondary" onClick={() => set({ x: W / 2 })}><AlignCenter /> Centre</Button>
          <Button size="sm" variant="secondary" onClick={() => set({ x: W - selected.w / 2 - unit * 0.07 })}><AlignRight /> Right</Button>
          <Button size="sm" variant="secondary" onClick={() => set({ y: H / 2 })}>Middle of the page</Button>
          <Button size="sm" variant="secondary" onClick={() => set({ x: W / 2, y: H / 2, w: W, h: H, angle: 0 })}>Fill the page</Button>
        </div>
      </More>
    </div>
  );
};
