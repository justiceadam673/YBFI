"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shuffle } from "lucide-react";
import { toast } from "sonner";
import { Pills } from "@/components/media/shared";
import { Group, Toggle } from "@/components/media/studio/controls";
import type { Working } from "@/components/media/studio/useStudio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { getDevotional } from "@/lib/dailyWalk";
import { formatDayRange, nigeriaDay } from "@/lib/dates";
import type { Mood } from "@/lib/design/colours";
import { compose, DESIGN_COUNT, numberOf, recipeFonts, recipeOf, suggest, type Content } from "@/lib/design/compose";
import { FONT_PAIRS, loadFonts } from "@/lib/design/fonts";
import { LAYOUTS } from "@/lib/design/layouts";
import { HANDLES, NO_WORDS, OCCASIONS, SAMPLE_PHOTO } from "@/lib/design/occasions";
import { drawDesign, ruler, type Pictures } from "@/lib/design/render";
import { formatOf, type Recipe, type Words } from "@/lib/design/types";
import type { Program } from "@/lib/programs";
import { cn } from "@/lib/utils";

const MOODS = [{ key: "any", label: "Any style" }, { key: "bold", label: "Bold" }, { key: "modern", label: "Modern" }, { key: "elegant", label: "Elegant" }, { key: "playful", label: "Playful" }, { key: "festive", label: "Festive" }, { key: "calm", label: "Calm" }] as const;
type MoodKey = (typeof MOODS)[number]["key"];
const PAGE = 9;
/** Each drawing takes memory, and phones have little of it. */
const MOST = PAGE * 20;

/** One suggestion, drawn small with the person's own words and photos. */
const Suggestion = ({ recipe, content, pictures, version, current, onPick }: { recipe: Recipe; content: Content; pictures: Pictures; version: number; current: boolean; onPick: () => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const { width, height } = formatOf(content.format);
  useEffect(() => {
    let live = true;
    // Waits for a pause in the typing, so that writing stays quick.
    const timer = setTimeout(() => void loadFonts(recipeFonts(recipe)).then(() => {
      if (!live || !canvas.current) return;
      drawDesign(canvas.current, compose(recipe, content, ruler()), pictures, 300);
      setReady(true);
    }), 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [recipe, content, pictures, version]);
  return (
    <button type="button" onClick={onPick} aria-pressed={current} aria-label={`${LAYOUTS[recipe.layout].label}, design ${numberOf(recipe).toLocaleString("en")}`} className={cn("block w-full overflow-hidden rounded-xl bg-secondary transition-transform duration-300 hover:scale-[1.03] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary", current && "ring-4 ring-primary")} style={{ aspectRatio: `${width} / ${height}` }}>
      <canvas ref={canvas} className={cn("h-full w-full transition-opacity duration-500", ready ? "opacity-100" : "opacity-0")} />
    </button>
  );
};

export const DesignsPanel = ({ studio }: { studio: Working }) => {
  const { design, start } = studio;
  const [mood, setMood] = useState<MoodKey>("any");
  const [layouts, setLayouts] = useState<string[] | undefined>();
  const [keep, setKeep] = useState({ colours: false, fonts: false, layout: false });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [number, setNumber] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { data: programs = [] } = useQuery({ queryKey: ["programs"], queryFn: () => unwrap(api.get<Program[]>("programs")) });
  const today = nigeriaDay();
  const upcoming = programs.filter((program) => program.end_date.slice(0, 10) >= today).slice(0, 4);

  const { format, words, photos, showLogo, recipe } = design;
  const [content, setContent] = useState<Content>({ format, words, photos, showLogo });
  useEffect(() => setContent({ format, words, photos, showLogo }), [format, words, photos, showLogo]);

  const kept = useRef(recipe);
  kept.current = recipe;
  const wish = useRef(() => [] as Recipe[]);
  wish.current = () => {
    const own = kept.current;
    const fixed: Partial<Recipe> = {
      ...(keep.colours ? { palette: own.palette, scheme: own.scheme, ...(own.colors ? { colors: own.colors } : {}) } : {}),
      ...(keep.fonts ? { fonts: own.fonts } : {}),
      ...(keep.layout ? { layout: own.layout } : {}),
    };
    const found = Array.from({ length: PAGE }, () => suggest({ mood: mood === "any" ? null : mood, photos: photos.length, keep: fixed, layouts }));
    // Neighbours share typefaces, so a page of suggestions stays light on mobile data.
    return found.map((item, index) => {
      const lead = found[index - (index % 3)];
      return keep.fonts || !FONT_PAIRS[lead.fonts].moods.some((each) => LAYOUTS[item.layout].moods.includes(each as Mood)) ? item : { ...item, fonts: lead.fonts };
    });
  };
  useEffect(() => setRecipes(wish.current()), [mood, layouts, keep, format]);

  useEffect(() => {
    const mark = end.current;
    if (!mark) return;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && setRecipes((old) => (old.length && old.length < MOST ? [...old, ...wish.current()] : old)), { rootMargin: "300px" });
    watcher.observe(mark);
    return () => watcher.disconnect();
    // Watching again after each page loads the next one when the end is still in view.
  }, [recipes.length]);

  const begin = (next: Partial<Words>, options: { format?: string; mood?: MoodKey; layouts?: string[] } = {}) => {
    const fresh = { format: options.format ?? format, words: { ...NO_WORDS, footer: HANDLES, ...next }, photos: photos.join() === SAMPLE_PHOTO ? [] : photos, showLogo };
    setMood(options.mood ?? "any");
    setLayouts(options.layouts);
    const wanted = options.mood && options.mood !== "any" ? options.mood : null;
    void start(suggest({ mood: options.layouts ? null : wanted, layouts: options.layouts, photos: fresh.photos.length }), fresh, true);
  };
  const verse = () => {
    const { verse: text, reference } = getDevotional(new Date(`${today}T12:00:00`));
    begin({ kicker: "Daily Walk", headline: text, detail: `${reference} (KJV)` });
  };
  const byNumber = () => {
    const wanted = Number(number.replace(/\D/g, ""));
    if (!wanted || wanted > DESIGN_COUNT) return void toast.error(`Please write a number from 1 to ${DESIGN_COUNT.toLocaleString("en")}.`);
    void start(recipeOf(wanted), content);
  };

  return (
    <div className="space-y-8">
      <Group title="What are you making?">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={verse}>Today's verse</Button>
          {upcoming.map((program) => (
            <Button key={program.id} size="sm" variant="secondary" className="max-w-full" onClick={() => begin({ headline: program.title, when: formatDayRange(program.start_date, program.end_date), where: program.location ?? "" })}>
              <span className="truncate">{program.title}</span>
            </Button>
          ))}
          {OCCASIONS.map((occasion) => (
            <Button key={occasion.label} size="sm" variant="secondary" onClick={() => begin(occasion.words, { format: occasion.format, mood: occasion.mood, layouts: occasion.layouts })}>{occasion.label}</Button>
          ))}
        </div>
      </Group>

      <Group title="Pick a design" action={<Button size="sm" onClick={() => setRecipes(wish.current())}><Shuffle /> New ideas</Button>}>
        <p className="text-sm text-muted-foreground">{DESIGN_COUNT.toLocaleString("en")} designs, shown with your own words. Keep scrolling for more.</p>
        <Pills label="Style" value={mood} onChange={(next) => { setMood(next); setLayouts(undefined); }} items={MOODS} />
        <div role="group" aria-label="Keep from my design" className="flex flex-wrap gap-2">
          <Toggle label="Keep my colours" on={keep.colours} onChange={(colours) => setKeep({ ...keep, colours })} />
          <Toggle label="Keep my fonts" on={keep.fonts} onChange={(fonts) => setKeep({ ...keep, fonts })} />
          <Toggle label="Keep my layout" on={keep.layout} onChange={(layout) => setKeep({ ...keep, layout })} />
        </div>
        <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); byNumber(); }}>
          <p className="mr-auto text-sm text-muted-foreground">
            {recipe.colors ? "Your own colours" : <>This is design <strong className="tabular-nums text-foreground">{numberOf(recipe).toLocaleString("en")}</strong></>}
          </p>
          <Input aria-label="Open a design by its number" placeholder="Number" inputMode="numeric" value={number} onChange={(event) => setNumber(event.target.value)} className="h-11 w-32" />
          <Button type="submit" variant="secondary">Open</Button>
        </form>
        <div className={cn("grid grid-cols-2 gap-3 pt-2", formatOf(format).width <= formatOf(format).height * 1.15 && "sm:grid-cols-3")}>
          {recipes.map((item, index) => (
            <Suggestion key={`${index}-${numberOf(item)}`} recipe={item} content={content} pictures={studio.pictures} version={studio.version} current={item === recipe} onPick={() => void start(item, content)} />
          ))}
        </div>
        <div ref={end} />
        {recipes.length >= MOST && <Button className="w-full" size="lg" onClick={() => setRecipes(wish.current())}><Shuffle /> Show me new ideas</Button>}
      </Group>
    </div>
  );
};
