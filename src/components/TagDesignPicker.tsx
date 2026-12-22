"use client";

import { memo, useMemo, useState } from "react";
import { Check, Shuffle } from "lucide-react";
import { TagArtwork } from "@/components/TagArtwork";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DESIGN_COUNT, colourNames, describeDesign, findDesigns, patterns, tagArtFor } from "@/lib/tagDesigns";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;
const ANY = "any";

/** The photo is 192 pixels wide on the tag and 70 on a small one, so its corners shrink with it. */
const smallCorners = (shape: string) => shape.replace(/(\d+)px/g, (_, size) => `${Math.round((Number(size) * 70) / 192)}px`);

interface SmallTagProps {
  participantCode: string;
  design: number | null;
  selected: boolean;
  disabled: boolean;
  onChoose: (design: number | null) => void;
}

const SmallTag = memo(({ participantCode, design, selected, disabled, onChoose }: SmallTagProps) => {
  const art = useMemo(() => tagArtFor(participantCode, design), [participantCode, design]);
  const { base, onBase, accent } = art.palette;
  return (
    <button
      type="button"
      aria-label={design ? describeDesign(design) : "The design made from your ID"}
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onChoose(design)}
      className={cn(
        "relative block w-full overflow-hidden rounded-2xl text-left ring-1 ring-border transition-transform duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-1",
        selected && "ring-4 ring-primary"
      )}
      style={{ backgroundColor: base, color: onBase }}
    >
      <span className="block px-3 py-2 text-xs font-extrabold">{design ? `No. ${design}` : "Made for you"}</span>
      <span className="relative flex h-24 items-center justify-center overflow-hidden">
        <TagArtwork art={art} />
        <span
          className="relative h-[70px] w-[70px]"
          style={{ backgroundColor: accent, border: `3px solid ${base}`, borderRadius: smallCorners(art.photoShape) }}
        />
      </span>
      <span className="block h-6" />
      <span className="block h-7" style={{ backgroundColor: accent }} />
      <span className="block h-5" />
      {selected && (
        <span className="absolute right-2 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-4 w-4" />
        </span>
      )}
    </button>
  );
});
SmallTag.displayName = "SmallTag";

interface TagDesignPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  participantCode: string;
  design: number | null;
  saving: boolean;
  onChoose: (design: number | null) => void;
}

/** Every design a tag can have, 24 at a time. */
export const TagDesignPicker = ({ open, onOpenChange, participantCode, design, saving, onChoose }: TagDesignPickerProps) => {
  const [pattern, setPattern] = useState(ANY);
  const [colour, setColour] = useState(ANY);
  const [shown, setShown] = useState(PAGE_SIZE);
  const found = useMemo(() => findDesigns(pattern === ANY ? undefined : pattern, colour === ANY ? undefined : colour), [pattern, colour]);
  const filtered = pattern !== ANY || colour !== ANY;

  const filter = (set: (value: string) => void) => (value: string) => {
    set(value);
    setShown(PAGE_SIZE);
  };
  const surprise = () => {
    const others = found.filter((item) => item !== design);
    onChoose(others[Math.floor(Math.random() * others.length)]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="pr-12 text-3xl">Choose a design</DialogTitle>
          <DialogDescription>
            There are {DESIGN_COUNT.toLocaleString("en")} designs. Tap one to put it on the tag. You can change it again later.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Select value={pattern} onValueChange={filter(setPattern)}>
            <SelectTrigger aria-label="Pattern">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All patterns</SelectItem>
              {patterns.map(({ name }) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={colour} onValueChange={filter(setColour)}>
            <SelectTrigger aria-label="Colour">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All colours</SelectItem>
              {colourNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button className="col-span-2 h-auto min-h-11 sm:col-span-1" onClick={surprise} disabled={saving}>
            <Shuffle /> Surprise me
          </Button>
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {found.length === 1 ? "1 design" : `${found.length.toLocaleString("en")} designs`}
        </p>
        <ul className="grid grid-cols-2 gap-3 min-[440px]:grid-cols-3 md:grid-cols-5">
          {!filtered && (
            <li>
              <SmallTag participantCode={participantCode} design={null} selected={design === null} disabled={saving} onChoose={onChoose} />
            </li>
          )}
          {found.slice(0, shown).map((item) => (
            <li key={item}>
              <SmallTag participantCode={participantCode} design={item} selected={design === item} disabled={saving} onChoose={onChoose} />
            </li>
          ))}
        </ul>
        {shown < found.length && (
          <Button variant="secondary" size="lg" onClick={() => setShown(shown + PAGE_SIZE)}>
            Show more designs
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
};
