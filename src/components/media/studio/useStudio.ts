"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { compose, recipeFonts, recompose, type Content } from "@/lib/design/compose";
import { LAST, OWN, picturesIn, readDraft, readPicture, saveDraft, savePicture, tidyPictures } from "@/lib/design/drafts";
import { loadFonts } from "@/lib/design/fonts";
import { loadPicture, preparePhoto } from "@/lib/design/pictures";
import { fontsIn, resetRuler, ruler, type Pictures } from "@/lib/design/render";
import { newElementId, type Design, type DesignElement, type Recipe } from "@/lib/design/types";
import { MINISTRY_LOGO } from "@/lib/ministry";

const STEPS = 80;
const problem = (error: unknown) => void toast.error((error as Error).message);

/** Changes that depend on the kind of element are checked where they are made, so any field is allowed here. */
export type ElementChanges = { [Key in keyof DesignElement]?: DesignElement[Key] } & Record<string, unknown>;

/** The design being made, with its history, its pictures and what is selected. */
export function useStudio(first: () => { recipe: Recipe; content: Content }) {
  const [design, setDesign] = useState<Design | null>(null);
  const [selectedId, select] = useState<string | null>(null);
  /** Grows whenever a picture or typeface arrives, so everything is drawn again. */
  const [version, setVersion] = useState(0);
  const [steps, setSteps] = useState({ back: 0, forward: 0 });
  const pictures = useRef<Pictures>(new Map());
  const current = useRef<Design | null>(null);
  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  const group = useRef({ name: "", at: 0 });
  const turn = useRef(0);

  const show = useCallback((next: Design) => {
    current.current = next;
    setDesign(next);
    setSteps({ back: past.current.length, forward: future.current.length });
  }, []);

  /** Loads what a design needs. A photo that is gone leaves its place empty. */
  const fetchPictures = useCallback(async (keys: string[]) => {
    const missing = keys.filter((key) => key && !pictures.current.has(key));
    await Promise.all(missing.map(async (key) => {
      try {
        if (!key.startsWith(OWN)) return void pictures.current.set(key, await loadPicture(key));
        const blob = await readPicture(key);
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        pictures.current.set(key, await loadPicture(url).finally(() => URL.revokeObjectURL(url)));
      } catch {
        // The empty place in the design shows that the picture is not there.
      }
    }));
    if (missing.length) setVersion((value) => value + 1);
  }, []);

  /** Makes a change that can be undone. Changes with the same name that follow quickly count as one. */
  const change = useCallback((next: Design | ((design: Design) => Design), name = "") => {
    const before = current.current;
    if (!before) return;
    const after = typeof next === "function" ? next(before) : next;
    if (after === before) return;
    const now = Date.now();
    if (!name || group.current.name !== name || now - group.current.at > 900) past.current = [...past.current.slice(1 - STEPS), before];
    group.current = { name, at: now };
    future.current = [];
    show(after);
  }, [show]);

  const step = useCallback((from: typeof past, to: typeof past) => {
    const next = from.current.at(-1);
    if (!next || !current.current) return;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, current.current];
    group.current.name = "";
    show(next);
  }, [show]);

  /** Lays the design out again. The fonts have to arrive first, because the words are measured. */
  const rework = useCallback(async (changes: Partial<Content & { recipe: Recipe }>, name = "") => {
    const mine = ++turn.current;
    const recipe = changes.recipe ?? current.current?.recipe;
    if (!recipe) return;
    await Promise.all([loadFonts(recipeFonts(recipe)), fetchPictures(changes.photos ?? [])]);
    // Someone who taps three designs quickly should end with the third.
    if (mine !== turn.current && changes.recipe) return;
    change((design) => recompose(design, changes, ruler()), name);
  }, [change, fetchPictures]);

  /** Shows the content in another design. What people added themselves comes along, unless `fresh` is set. */
  const start = useCallback(async (recipe: Recipe, content: Content, fresh = false) => {
    const mine = ++turn.current;
    await Promise.all([loadFonts(recipeFonts(recipe)), fetchPictures([MINISTRY_LOGO, ...content.photos])]);
    if (mine !== turn.current) return;
    const next = compose(recipe, content, ruler());
    const before = current.current;
    select(null);
    if (!before) return show(next);
    const own = fresh || before.format !== next.format ? [] : before.elements.filter((element) => !element.part);
    change({ ...next, elements: [...next.elements, ...own] });
  }, [change, fetchPictures, show]);

  const open = useCallback(async (next: Design) => {
    await Promise.all([loadFonts([...recipeFonts(next.recipe), ...fontsIn(next)]), fetchPictures([MINISTRY_LOGO, ...picturesIn(next)])]);
    select(null);
    if (current.current) change(next);
    else show(next);
  }, [change, fetchPictures, show]);

  const begin = useRef(first);
  useEffect(() => {
    let live = true;
    readDraft(LAST)
      .catch(() => undefined)
      .then(async (draft) => {
        if (!live) return;
        if (draft) await open(draft.design);
        else {
          const { recipe, content } = begin.current();
          await start(recipe, content);
        }
      })
      .catch(problem);
    void tidyPictures().catch(() => {});
    return () => {
      live = false;
    };
  }, [open, start]);

  useEffect(() => {
    if (!design) return;
    // Private windows can refuse storage; the studio still works there.
    const timer = setTimeout(() => void saveDraft({ id: LAST, name: "", updated: Date.now(), design, thumb: "" }).catch(() => {}), 800);
    return () => clearTimeout(timer);
  }, [design]);

  // A typeface that was just chosen changes the widths of the words when it arrives.
  const fontKey = design ? [...new Set(fontsIn(design).map(({ font, weight }) => `${font}/${weight}`))].sort().join() : "";
  useEffect(() => {
    if (!fontKey) return;
    let live = true;
    void loadFonts(fontKey.split(",").map((item) => ({ font: item.split("/")[0], weight: Number(item.split("/")[1]) }))).then(() => {
      if (!live) return;
      resetRuler();
      setVersion((value) => value + 1);
    });
    return () => {
      live = false;
    };
  }, [fontKey]);

  const edit = useCallback((id: string, changes: ElementChanges, name = "") =>
    change((design) => ({ ...design, elements: design.elements.map((element) => (element.id === id ? ({ ...element, ...changes, touched: true } as DesignElement) : element)) }), name && `${id}-${name}`), [change]);

  const add = useCallback((element: DesignElement) => {
    change((design) => ({ ...design, elements: [...design.elements, element] }));
    select(element.id);
  }, [change]);

  const remove = useCallback((id: string) => {
    // A part of the layout is only hidden, or the next change of words would bring it back.
    change((design) => ({ ...design, elements: design.elements.flatMap((element) => (element.id !== id ? [element] : element.part ? [{ ...element, hidden: true, touched: true }] : [])) }));
    select(null);
  }, [change]);

  const duplicate = useCallback((id: string) => {
    const element = current.current?.elements.find((item) => item.id === id);
    if (!element) return;
    const shift = Math.max(element.w, element.h) * 0.06;
    const copy = { ...element, id: newElementId(), part: undefined, x: element.x + shift, y: element.y + shift };
    add(copy.kind === "text" ? { ...copy, word: undefined } : copy);
  }, [add]);

  const move = useCallback((id: string, to: "up" | "down" | "front" | "back") => change((design) => {
    const from = design.elements.findIndex((element) => element.id === id);
    const elements = [...design.elements];
    const [element] = elements.splice(from, 1);
    elements.splice({ up: from + 1, down: Math.max(0, from - 1), front: elements.length, back: 0 }[to], 0, element);
    return { ...design, elements };
  }), [change]);

  /** Takes in a photo from the device and gives back its key. */
  const addPicture = useCallback(async (file: Blob) => {
    const blob = await preparePhoto(file);
    const key = `${OWN}${newElementId()}${newElementId()}`;
    const url = URL.createObjectURL(blob);
    try {
      pictures.current.set(key, await loadPicture(url));
    } finally {
      URL.revokeObjectURL(url);
    }
    await savePicture(key, blob).catch(() => {});
    setVersion((value) => value + 1);
    return key;
  }, []);

  const selected = design?.elements.find((element) => element.id === selectedId) ?? null;
  return useMemo(() => ({
    design, selected, select, version, pictures: pictures.current, change, rework, start, open, edit, add, remove, duplicate, move, addPicture, fetchPictures,
    undo: () => step(past, future), redo: () => step(future, past), canUndo: steps.back > 0, canRedo: steps.forward > 0,
  }), [design, selected, version, change, rework, start, open, edit, add, remove, duplicate, move, addPicture, fetchPictures, step, steps]);
}

export type StudioState = ReturnType<typeof useStudio>;
/** What the panels get: there is always a design by then. */
export type Working = StudioState & { design: Design };
