"use client";

import { type MouseEvent, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Images, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { type FilmPhoto, MAX_PHOTOS } from "@/lib/film";
import { cn } from "@/lib/utils";

export interface DraftPhoto extends FilmPhoto {
  picture: ImageBitmap;
  /** A small copy for the page. */
  preview: string;
}

const LONGEST_SIDE = 2000;
const PREVIEW_SIDE = 480;

/** Reads a picture and makes it no larger than the video needs, so that many fit in a phone's memory. */
async function readPhoto(file: Blob): Promise<DraftPhoto> {
  const original = await createImageBitmap(file).catch(() => {
    throw new Error("One picture could not be opened. Please choose a JPG, PNG or WEBP.");
  });
  const shrink = (longest: number) => {
    const scale = Math.min(1, longest / Math.max(original.width, original.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(original.width * scale);
    canvas.height = Math.round(original.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(original, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  const preview = shrink(PREVIEW_SIDE).toDataURL("image/jpeg", 0.8);
  const picture = await createImageBitmap(shrink(LONGEST_SIDE));
  original.close();
  const ratio = picture.width / picture.height;
  // Faces are most often above the middle, and higher still in an upright picture.
  return { id: crypto.randomUUID(), ratio, focus: { x: 0.5, y: ratio < 1 ? 0.3 : 0.4 }, words: "", picture, preview };
}

/** Swaps an item with its neighbour. */
export function moved<T>(items: T[], from: number, by: number) {
  const next = [...items];
  const to = from + by;
  if (to < 0 || to >= items.length) return items;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

interface FilmPhotosProps {
  photos: DraftPhoto[];
  onChange: (change: (photos: DraftPhoto[]) => DraftPhoto[]) => void;
}

export const FilmPhotos = ({ photos, onChange }: FilmPhotosProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [reading, setReading] = useState(0);
  const [showGallery, setShowGallery] = useState(false);
  const gallery = useQuery({
    queryKey: ["gallery_images"],
    queryFn: () => unwrap(api.get<{ id: string; title: string | null; image_url: string }[]>("gallery_images")),
    enabled: showGallery,
  });
  const index = photos.findIndex((photo) => photo.id === open);
  const photo = photos[index];
  const change = (changes: Partial<DraftPhoto>) => onChange((all) => all.map((item) => (item.id === open ? { ...item, ...changes } : item)));

  const add = async (files: Blob[]) => {
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) toast.error(`A video holds up to ${MAX_PHOTOS} pictures. The first ${Math.max(0, room)} are added.`);
    const chosen = files.slice(0, Math.max(0, room));
    setReading(chosen.length);
    // One after the other, because large photos opened together can fill a phone's memory.
    for (const file of chosen) {
      try {
        const read = await readPhoto(file);
        onChange((all) => [...all, read]);
      } catch (error) {
        toast.error((error as Error).message);
      }
      setReading((left) => left - 1);
    }
  };

  const addFromGallery = async (address: string) => {
    try {
      const response = await fetch(address);
      if (!response.ok) throw new Error();
      await add([await response.blob()]);
    } catch {
      toast.error("This picture could not be loaded. Please try again.");
    }
  };

  const place = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    // Pressed with the keyboard, there is no point to take.
    if (!event.detail) return;
    change({ focus: { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height } });
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*"
        aria-label="Add pictures"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          add([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      {photos.length > 0 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {photos.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                aria-label={`Picture ${i + 1}${item.words ? `: ${item.words}` : ""}`}
                aria-expanded={item.id === open}
                onClick={() => setOpen(item.id === open ? null : item.id)}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-2xl focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  item.id === open && "ring-4 ring-foreground ring-offset-2 ring-offset-background"
                )}
              >
                <img src={item.preview} alt="" className="h-full w-full object-cover" style={{ objectPosition: `${item.focus.x * 100}% ${item.focus.y * 100}%` }} />
                {item.words && <span className="absolute inset-x-0 bottom-0 truncate bg-flame px-2 py-1 text-left text-xs font-bold text-flame-foreground">{item.words}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {photo && (
        <div className="grid gap-5 rounded-3xl bg-card p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <button type="button" aria-label="Tap what must stay in view" onClick={place} className="relative mx-auto block w-fit cursor-crosshair overflow-hidden rounded-2xl">
              <img src={photo.preview} alt="" className="block max-h-72" />
              <span
                aria-hidden
                style={{ left: `${photo.focus.x * 100}%`, top: `${photo.focus.y * 100}%` }}
                className="pointer-events-none absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-flame shadow-elevated"
              />
            </button>
            <p className="mt-2 text-center text-sm text-muted-foreground">Tap the face that must stay in view.</p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="film-photo-words">Big words with this picture</Label>
              <Textarea id="film-photo-words" rows={2} maxLength={90} placeholder="Leave empty for a picture only" value={photo.words} onChange={(event) => change({ words: event.target.value })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="icon" aria-label="Move earlier" disabled={index === 0} onClick={() => onChange((all) => moved(all, index, -1))}><ArrowLeft /></Button>
              <Button variant="secondary" size="icon" aria-label="Move later" disabled={index === photos.length - 1} onClick={() => onChange((all) => moved(all, index, 1))}><ArrowRight /></Button>
              <Button variant="secondary" onClick={() => { onChange((all) => all.filter((item) => item.id !== photo.id)); setOpen(null); }}><Trash2 /> Remove</Button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" disabled={reading > 0 || photos.length >= MAX_PHOTOS} onClick={() => input.current?.click()}>
          <ImagePlus /> {reading > 0 ? `Opening ${reading}...` : photos.length ? "Add more" : "Add pictures"}
        </Button>
        <Button size="lg" variant="outline" aria-expanded={showGallery} onClick={() => setShowGallery(!showGallery)}>
          <Images /> From our gallery
        </Button>
      </div>
      {showGallery && (
        <div className="rounded-3xl bg-secondary p-4">
          {gallery.data?.length ? (
            <ul className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
              {gallery.data.map((image) => (
                <li key={image.id}>
                  <button type="button" disabled={reading > 0} aria-label={`Add ${image.title || "this picture"}`} onClick={() => addFromGallery(image.image_url)} className="block aspect-square w-full overflow-hidden rounded-2xl transition-transform duration-300 hover:scale-95">
                    <img src={image.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{gallery.isError ? "The gallery could not be loaded." : gallery.isPending ? "Loading..." : "The gallery has no pictures yet."}</p>
          )}
        </div>
      )}
    </>
  );
};
