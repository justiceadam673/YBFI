"use client";

import { useEffect, useRef, useState } from "react";
import { Brush as BrushIcon, Image as ImageIcon, Layers, LayoutTemplate, Palette, Redo2, Shapes, Type, Undo2 } from "lucide-react";
import { Pick } from "@/components/media/shared";
import { DesignsPanel } from "@/components/media/studio/DesignsPanel";
import { EditPanel } from "@/components/media/studio/EditPanel";
import { ColoursPanel, DrawPanel, LayersPanel, PhotosPanel, ShapesPanel, WordsPanel } from "@/components/media/studio/panels";
import { SaveBar } from "@/components/media/studio/SaveBar";
import { Stage, type Brush } from "@/components/media/studio/Stage";
import { useStudio, type Working } from "@/components/media/studio/useStudio";
import { Button } from "@/components/ui/button";
import { numberOf } from "@/lib/design/compose";
import { LAYOUTS } from "@/lib/design/layouts";
import { NO_WORDS, SAMPLE_PHOTO } from "@/lib/design/occasions";
import { FORMATS } from "@/lib/design/types";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "designs", label: "Designs", Icon: LayoutTemplate },
  { key: "words", label: "Words", Icon: Type },
  { key: "colours", label: "Colours", Icon: Palette },
  { key: "photos", label: "Photos", Icon: ImageIcon },
  { key: "shapes", label: "Shapes", Icon: Shapes },
  { key: "draw", label: "Draw", Icon: BrushIcon },
  { key: "layers", label: "Layers", Icon: Layers },
] as const;
type Tab = (typeof TABS)[number]["key"];
/** Where tapping a part of the design opens its settings. */
const EDITABLE: Tab[] = ["designs", "words", "colours", "photos", "shapes", "layers"];

const SIZES = FORMATS.map(({ key, label, print, width, height }) => ({ key, label: print ? `${label}, ${Math.round(print[0])} x ${Math.round(print[1])} mm` : `${label}, ${width} x ${height}` }));

/** The first thing people see: the ministry's own colours, with a photo in the logo's flame. */
const opening = () => ({
  recipe: { layout: LAYOUTS.findIndex((layout) => layout.key === "flame"), palette: 0, scheme: 0, fonts: 0, pattern: 0, variant: 4 },
  content: { format: "portrait", words: { ...NO_WORDS, kicker: "This Sunday", headline: "Come and build with us", detail: "Add the time and place under Words" }, photos: [SAMPLE_PHOTO], showLogo: true },
});

const Workspace = ({ studio }: { studio: Working }) => {
  const { design, selected, select, start } = studio;
  const [tab, setTab] = useState<Tab>("designs");
  const [editing, setEditing] = useState(false);
  const [brush, setBrush] = useState<Brush>({ brush: "brush", color: "#fab300", width: 0.02, petals: 1, mirror: false, repeats: 0 });
  /** On a phone the keyboard takes half the screen, so the design makes room while someone writes. */
  const [typing, setTyping] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const drawing = tab === "draw";
  const selectedId = selected?.id;

  // Tapping something in the design opens its settings; tapping beside it goes back.
  useEffect(() => setEditing(Boolean(selectedId) && EDITABLE.includes(tab)), [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = (next: Tab) => {
    setTab(next);
    setEditing(false);
    if (next === "draw" && selected?.kind !== "drawing") select(null);
    // Starts at the top of the tool, not halfway down where the last one was left.
    requestAnimationFrame(() => {
      const top = panel.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || window.innerWidth < 1024) panel.current?.scrollIntoView({ block: "start" });
    });
  };
  const resize = (format: string) => {
    // Parts placed by hand belong to the old page, so the layout is made again for the new one, and additions move along.
    const from = FORMATS.find((item) => item.key === design.format)!;
    const to = FORMATS.find((item) => item.key === format)!;
    const by = Math.min(to.width / from.width, to.height / from.height);
    const own = design.elements.filter((element) => !element.part).map((element) => ({ ...element, x: (element.x / from.width) * to.width, y: (element.y / from.height) * to.height, w: element.w * by, h: element.h * by, ...(element.kind === "text" ? { size: element.size * by } : {}), ...(element.kind === "shape" && element.stroke ? { stroke: { ...element.stroke, width: element.stroke.width * by } } : {}) }));
    const { words, photos, showLogo, recipe } = design;
    void start(recipe, { format, words, photos, showLogo }).then(() => own.length && studio.change((now) => (now.format === format ? { ...now, elements: [...now.elements, ...own] as typeof now.elements } : now), "resize"));
  };

  return (
    <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-start">
      {/* On a phone the design stays in view above the tools, so every change can be seen. */}
      <div className="sticky top-16 z-20 -mx-5 border-b bg-secondary px-4 pb-3 pt-3 sm:-mx-8 lg:top-24 lg:mx-0 lg:rounded-3xl lg:border-0 lg:p-6">
        <div className="mb-3 flex items-center gap-1">
          <Pick label="Size" value={design.format} onChange={resize} items={SIZES} className="h-11 min-w-0 flex-1 bg-background" />
          <Button size="icon" variant="ghost" aria-label="Undo" disabled={!studio.canUndo} onClick={studio.undo}><Undo2 /></Button>
          <Button size="icon" variant="ghost" aria-label="Redo" disabled={!studio.canRedo} onClick={studio.redo}><Redo2 /></Button>
          <div className="lg:hidden"><SaveBar studio={studio} compact /></div>
        </div>
        <Stage studio={studio} brush={drawing ? brush : null} onDrawn={select} className={cn("transition-[height] duration-300 lg:h-[calc(100svh-19.5rem)] lg:min-h-80", typing ? "h-[20svh]" : "h-[34svh]")} />
        <div className="hidden pt-5 lg:block"><SaveBar studio={studio} /></div>
      </div>

      <div
        ref={panel}
        className="min-w-0 scroll-mt-[calc(34svh+9rem)] lg:scroll-mt-24"
        onFocus={(event) => setTyping(event.target.matches("textarea, input:not([type=range], [type=color], [type=file])"))}
        onBlur={() => setTyping(false)}
      >
        <nav aria-label="Design tools" className={cn("-mx-5 bg-background px-3 py-2 sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:px-0 lg:pb-4 lg:pt-0", !typing && "sticky top-[calc(34svh+9rem)] z-10")}>
          <ul className="flex gap-1">
            {TABS.map(({ key, label, Icon }) => (
              <li key={key} className="min-w-0 flex-1">
                <button type="button" aria-current={tab === key && !editing ? "true" : undefined} onClick={() => show(key)} className={cn("flex w-full flex-col items-center gap-1 rounded-2xl py-2 text-[11px] sm:text-xs font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary", tab === key && !editing ? "bg-foreground text-background" : "hover:bg-secondary")}>
                  <Icon className="h-5 w-5" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="pt-4 lg:pt-0">
          {/* Stays in place behind the other tools, so the suggestions are still there afterwards. */}
          <div hidden={tab !== "designs" || (editing && Boolean(selected))}><DesignsPanel studio={studio} /></div>
          {editing && selected ? <EditPanel studio={studio} onClose={() => select(null)} /> : (
            <>
              {tab === "words" && <WordsPanel studio={studio} />}
              {tab === "colours" && <ColoursPanel studio={studio} />}
              {tab === "photos" && <PhotosPanel studio={studio} />}
              {tab === "shapes" && <ShapesPanel studio={studio} />}
              {tab === "draw" && <DrawPanel studio={studio} brush={brush} setBrush={setBrush} />}
              {tab === "layers" && <LayersPanel studio={studio} onEdit={() => setEditing(true)} />}
            </>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{selected ? "" : `Design ${numberOf(design.recipe)}`}</p>
    </div>
  );
};

/** The design studio. Everything happens in the browser, so nothing is uploaded or stored on the site. */
export const Editor = () => {
  const studio = useStudio(opening);
  if (!studio.design) return <p className="py-16 text-lg text-muted-foreground">Opening the studio...</p>;
  return <Workspace studio={studio as Working} />;
};
