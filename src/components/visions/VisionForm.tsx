"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Music, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, uploadFile } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { nigeriaDay } from "@/lib/dates";
import { STATUSES, type Vision } from "@/lib/visions";
import { cn } from "@/lib/utils";

export type VisionValues = Omit<Vision, "id" | "dreamer_name" | "can_edit">;

interface FilePickerProps {
  kind: "vision-image" | "vision-audio";
  accept: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
}

const FilePicker = ({ kind, accept, label, value, onChange }: FilePickerProps) => {
  const upload = useMutation({
    mutationFn: (file: File) => unwrap(uploadFile(file, kind)),
    onSuccess: onChange,
    onError: (error) => toast.error(error.message),
  });
  const Icon = kind === "vision-image" ? ImagePlus : Music;
  if (value) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-secondary">
        {kind === "vision-image" ? (
          <img src={value} alt="" className="h-28 w-full object-cover" />
        ) : (
          <p className="flex h-28 items-center gap-3 p-4 font-semibold">
            <Music aria-hidden="true" /> Music added
          </p>
        )}
        <Button type="button" variant="secondary" size="icon" className="absolute right-2 top-2" aria-label={`Remove the ${label}`} onClick={() => onChange("")}>
          <X />
        </Button>
      </div>
    );
  }
  return (
    <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl bg-secondary font-semibold transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-sky hover:text-sky-foreground">
      <Icon aria-hidden="true" />
      {upload.isPending ? "Uploading..." : `Add ${label}`}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        disabled={upload.isPending}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) upload.mutate(file);
        }}
      />
    </label>
  );
};

interface VisionFormProps {
  /** The record to edit. Without it, the form makes a new one. */
  vision?: Vision;
  saving: boolean;
  onSave: (values: VisionValues) => void;
}

export const VisionForm = ({ vision, saving, onSave }: VisionFormProps) => {
  const [category, setCategory] = useState<Vision["category"]>(vision?.category ?? "dream");
  const [values, setValues] = useState({
    title: vision?.title ?? "",
    description: vision?.description ?? "",
    status: vision?.status ?? "waiting",
    date_received: vision?.date_received ?? nigeriaDay(),
    scripture_reference: vision?.scripture_reference ?? "",
    reflection_notes: vision?.reflection_notes ?? "",
    background_image_url: vision?.background_image_url ?? "",
    audio_url: vision?.audio_url ?? "",
  });
  const set = (key: keyof typeof values) => (value: string) => setValues((current) => ({ ...current, [key]: value }));

  const suggest = useMutation({
    mutationFn: () =>
      unwrap(api.post<{ scripture: string }>("suggest-scripture", { title: values.title, description: values.description, category })),
    onSuccess: ({ scripture }) => scripture && set("scripture_reference")(scripture),
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      ...values,
      category,
      title: values.title.trim(),
      description: values.description.trim(),
      scripture_reference: values.scripture_reference.trim() || null,
      reflection_notes: values.reflection_notes.trim() || null,
      background_image_url: values.background_image_url || null,
      audio_url: values.audio_url || null,
    });
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-2 text-sm font-medium">What did you receive?</legend>
        {(["dream", "vision"] as const).map((option) => (
          <label
            key={option}
            className={cn(
              "cursor-pointer rounded-2xl p-4 text-center font-semibold capitalize transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
              category === option ? "bg-brand text-white" : "bg-secondary hover:bg-sky hover:text-sky-foreground"
            )}
          >
            <input type="radio" name="vision-category" className="sr-only" checked={category === option} onChange={() => setCategory(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="vision-title">Title</Label>
        <Input id="vision-title" required maxLength={200} value={values.title} onChange={(event) => set("title")(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="vision-description">What did you see?</Label>
        <Textarea id="vision-description" required rows={6} value={values.description} onChange={(event) => set("description")(event.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="vision-date">When</Label>
          <Input id="vision-date" type="date" required value={values.date_received} onChange={(event) => set("date_received")(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="vision-status">Where it stands</Label>
          <Select value={values.status} onValueChange={set("status")}>
            <SelectTrigger id="vision-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="vision-scripture">Scripture (optional)</Label>
        <Input
          id="vision-scripture"
          placeholder="Joel 2:28"
          value={values.scripture_reference}
          onChange={(event) => set("scripture_reference")(event.target.value)}
        />
        <Button type="button" variant="secondary" disabled={suggest.isPending || !values.description.trim()} onClick={() => suggest.mutate()}>
          <Sparkles /> {suggest.isPending ? "Looking..." : "Suggest a scripture"}
        </Button>
      </div>
      <div className="space-y-2">
        <Label htmlFor="vision-notes">What God is showing you in it (optional)</Label>
        <Textarea id="vision-notes" rows={3} value={values.reflection_notes} onChange={(event) => set("reflection_notes")(event.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FilePicker kind="vision-image" accept="image/jpeg,image/png,image/webp" label="picture" value={values.background_image_url} onChange={set("background_image_url")} />
        <FilePicker kind="vision-audio" accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg" label="music" value={values.audio_url} onChange={set("audio_url")} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving..." : vision ? "Save changes" : `Save this ${category}`}
      </Button>
    </form>
  );
};
