"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { getDevotional } from "@/lib/dailyWalk";
import { formatDayRange, nigeriaDay } from "@/lib/dates";
import { MINISTRY_LOGO, ministryLinks } from "@/lib/ministry";
import type { Program } from "@/lib/programs";
import { type Design, drawDesign, FORMATS, LAYOUTS, PALETTES } from "@/lib/studio";
import { cn } from "@/lib/utils";

const FOOTER = ministryLinks.map((link) => link.handle).join("   ");

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This picture could not be opened. Please try a JPG or PNG."));
    image.src = src;
  });

const Step = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="space-y-3">
    <legend className="mb-3 text-xl font-bold">{title}</legend>
    {children}
  </fieldset>
);

/** Makes a finished graphic in the ministry's colours, ready to download or share. */
export const Studio = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [design, setDesign] = useState<Design>({
    format: "square", layout: "flame", palette: "blue", kicker: "This Sunday", headline: "Come and build with us", detail: "Add the time and place here", footer: FOOTER, focus: 0.5,
  });
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const { data: programs = [] } = useQuery({ queryKey: ["programs"], queryFn: () => unwrap(api.get<Program[]>("programs")) });
  const today = nigeriaDay();
  const upcoming = programs.filter((program) => program.end_date.slice(0, 10) >= today).slice(0, 3);
  const set = (changes: Partial<Design>) => setDesign((current) => ({ ...current, ...changes }));

  useEffect(() => {
    loadImage(MINISTRY_LOGO).then(setLogo, () => setLogo(null));
    const own = getComputedStyle(document.body).fontFamily;
    // A canvas draws with a fallback font unless the real one, the first in the list, has arrived.
    const archivo = own.split(",")[0];
    Promise.allSettled([500, 600, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${archivo}`))).then(() => setFamily(own));
    const probe = new File([], "design.png", { type: "image/png" });
    setCanShare(Boolean(navigator.canShare?.({ files: [probe] })));
  }, []);

  useEffect(() => {
    if (canvas.current && family) drawDesign(canvas.current, design, { logo, photo, family });
  }, [design, logo, photo, family]);

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return setPhoto(null);
    const url = URL.createObjectURL(file);
    try {
      setPhoto(await loadImage(url));
      if (design.layout === "words") set({ layout: "photo" });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const fillVerse = () => {
    const { verse, reference } = getDevotional(new Date(`${today}T12:00:00`));
    set({ kicker: "Daily Walk", headline: verse, detail: `${reference} (KJV)` });
  };
  const fillProgram = (program: Program) =>
    set({ kicker: formatDayRange(program.start_date, program.end_date), headline: program.title, detail: program.location ?? "" });

  const toFile = () =>
    new Promise<File>((resolve, reject) =>
      canvas.current!.toBlob(
        (blob) => (blob ? resolve(new File([blob], `ybfi-${design.format}-${today}.png`, { type: "image/png" })) : reject(new Error("The picture could not be made. Please try again."))),
        "image/png"
      )
    );
  const download = async () => {
    try {
      const file = await toFile();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ files: [await toFile()] });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError") toast.error("Sharing did not work. Please download the picture instead.");
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start">
      <div className="rounded-3xl bg-secondary p-4 sm:p-8 lg:sticky lg:top-24 lg:order-2">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Preview: ${[design.kicker, design.headline, design.detail].filter(Boolean).join(". ")}`}
          className="mx-auto max-h-[46svh] max-w-full rounded-xl shadow-elevated lg:max-h-[62svh]"
        />
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={download} disabled={!family}>
            <Download /> Download
          </Button>
          {canShare && (
            <Button size="lg" variant="outline" onClick={share} disabled={!family}>
              <Share2 /> Share
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-10">
        <Step title="Start from">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={fillVerse}>Today's verse</Button>
            {upcoming.map((program) => (
              <Button key={program.id} variant="secondary" className="max-w-full" onClick={() => fillProgram(program)}>
                <span className="truncate">{program.title}</span>
              </Button>
            ))}
          </div>
        </Step>
        <Step title="Size">
          <Pills label="Size" value={design.format} onChange={(format) => set({ format })} items={FORMATS} />
        </Step>
        <Step title="Look">
          <Pills label="Layout" value={design.layout} onChange={(layout) => set({ layout })} items={LAYOUTS} />
          <div role="group" aria-label="Colour" className="flex gap-3 pt-1">
            {PALETTES.map((palette) => (
              <button
                key={palette.key}
                type="button"
                aria-label={palette.label}
                aria-pressed={palette.key === design.palette}
                onClick={() => set({ palette: palette.key })}
                style={{ background: `linear-gradient(135deg, ${palette.background} 60%, ${palette.accent} 60%)` }}
                className={cn(
                  "h-14 w-14 rounded-2xl ring-offset-4 ring-offset-background transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary",
                  palette.key === design.palette && "ring-4 ring-foreground"
                )}
              />
            ))}
          </div>
        </Step>
        <Step title="Words">
          <div className="space-y-2">
            <Label htmlFor="studio-kicker">Small line on top</Label>
            <Input id="studio-kicker" maxLength={80} value={design.kicker} onChange={(event) => set({ kicker: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="studio-headline">Main words</Label>
            <Textarea id="studio-headline" rows={3} maxLength={400} value={design.headline} onChange={(event) => set({ headline: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="studio-detail">Details</Label>
            <Textarea id="studio-detail" rows={2} maxLength={240} value={design.detail} onChange={(event) => set({ detail: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="studio-footer">Bottom line</Label>
            <Input id="studio-footer" maxLength={100} value={design.footer} onChange={(event) => set({ footer: event.target.value })} />
          </div>
        </Step>
        {design.layout !== "words" && (
          <Step title="Photo">
            <Input type="file" aria-label="Photo" accept="image/*" onChange={(event) => choosePhoto(event.target.files?.[0])} />
            <p className="text-sm text-muted-foreground">It stays on your device and is not uploaded.</p>
            {photo && (
              <div className="space-y-2">
                <Label htmlFor="studio-focus">Move the photo</Label>
                <input id="studio-focus" type="range" min={0} max={1} step={0.01} value={design.focus} onChange={(event) => set({ focus: Number(event.target.value) })} className="h-11 w-full accent-primary" />
              </div>
            )}
          </Step>
        )}
      </div>
    </div>
  );
};
