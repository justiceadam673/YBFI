"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { toProfilePhoto } from "@/lib/images";

interface PhotoFieldProps {
  name: string;
  /** The picture already on their account. */
  current: string | null;
  /** The new one, not saved yet. */
  chosen: Blob | null;
  onChoose: (photo: Blob) => void;
}

/** Lets someone take or choose a picture of themselves, and shows it before it is saved. */
export const PhotoField = ({ name, current, chosen, onChoose }: PhotoFieldProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!chosen) return;
    const url = URL.createObjectURL(chosen);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [chosen]);

  const choose = async (file: File) => {
    try {
      onChoose(await toProfilePhoto(file));
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const photo = preview ?? current;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <PersonPhoto name={name} photo={photo} className="h-32 w-32 rounded-[2rem] text-5xl" />
      <div className="min-w-0 flex-1 basis-48 space-y-3">
        <h2 className="text-2xl font-extrabold">Your picture</h2>
        <p className="text-muted-foreground">A clear picture of your face, so your YBFI family knows you.</p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Your picture"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) choose(file);
          }}
        />
        <Button id="details-photo" type="button" variant="secondary" onClick={() => input.current?.click()}>
          <Camera /> {photo ? "Change picture" : "Add your picture"}
        </Button>
      </div>
    </div>
  );
};
