"use client";

import { type FormEvent, useEffect, useState } from "react";
import { ImagePlus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { ProgramCover } from "@/components/programs/ProgramCover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { uploadFile } from "@/lib/api";
import { fromMomentInput, isDeadlinePassed, nigeriaDay, toMomentInput } from "@/lib/dates";
import type { CustomField, Program } from "@/lib/programs";

export type ProgramValues = Pick<
  Program,
  "title" | "description" | "image_url" | "start_date" | "end_date" | "registration_deadline" | "registration_opens_at" | "location" | "max_participants" | "is_active"
> & { custom_fields: CustomField[] };

interface ProgramFormProps {
  /** The programme to edit. Without it, the form makes a new one. */
  program?: Program;
  saving: boolean;
  onSave: (values: ProgramValues) => void;
}

const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

export const ProgramForm = ({ program, saving, onSave }: ProgramFormProps) => {
  const [values, setValues] = useState({
    title: program?.title ?? "",
    description: program?.description ?? "",
    start_date: program?.start_date ?? "",
    end_date: program?.end_date ?? "",
    registration_deadline: program?.registration_deadline ?? "",
    location: program?.location ?? "",
    max_participants: program?.max_participants?.toString() ?? "",
  });
  const [opensLater, setOpensLater] = useState(Boolean(program?.registration_opens_at));
  const [opensAt, setOpensAt] = useState(program?.registration_opens_at ? toMomentInput(program.registration_opens_at) : `${nigeriaDay(1)}T09:00`);
  const [visible, setVisible] = useState(program?.is_active ?? true);
  const [fields, setFields] = useState<CustomField[]>(program?.custom_fields ?? []);
  const [imageUrl, setImageUrl] = useState(program?.image_url ?? null);
  const [image, setImage] = useState<{ file: File; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  // The design a new programme gets if no picture is added is made from its id, which it does not have yet.
  const cover = program?.image_url ? null : program;

  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image.preview);
  }, [image]);

  const set = (key: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));
  const changeField = (id: string, change: Partial<CustomField>) =>
    setFields((current) => current.map((field) => (field.id === id ? { ...field, ...change } : field)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const registration_opens_at = opensLater ? fromMomentInput(opensAt) : null;
    if (registration_opens_at && isDeadlinePassed(values.registration_deadline, Date.parse(registration_opens_at))) {
      toast.error("Registration must open before the last day to register.");
      return;
    }
    let image_url = imageUrl;
    if (image) {
      setUploading(true);
      const { data, error } = await uploadFile(image.file, "program");
      setUploading(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      image_url = data;
      // Keep the address, so that saving again after an error does not upload twice.
      setImageUrl(data);
      setImage(null);
    }
    onSave({
      ...values,
      title: values.title.trim(),
      description: values.description.trim() || null,
      location: values.location.trim() || null,
      max_participants: values.max_participants ? Number(values.max_participants) : null,
      image_url,
      registration_opens_at,
      is_active: visible,
      custom_fields: fields.filter((field) => field.label.trim()).map((field) => ({ ...field, label: field.label.trim() })),
    });
  };

  const field = (key: keyof typeof values, label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`program-${key}`}>{label}</Label>
      <Input id={`program-${key}`} value={values[key]} onChange={set(key)} {...extra} />
    </div>
  );
  const picture = image?.preview ?? imageUrl;

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      {field("title", "Name of the programme", { required: true, maxLength: 200, placeholder: "Youth Conference 2027" })}
      <div className="space-y-2">
        <Label htmlFor="program-description">What is it about?</Label>
        <Textarea id="program-description" rows={4} value={values.description} onChange={set("description")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {field("start_date", "Starts", { type: "date", required: true })}
        {field("end_date", "Ends", { type: "date", required: true, min: values.start_date })}
        {field("registration_deadline", "Last day to register", { type: "date", required: true, max: values.end_date })}
        {field("max_participants", "Places (optional)", { type: "number", min: 1, step: 1, placeholder: "No limit" })}
      </div>
      <div className="rounded-2xl bg-secondary p-4">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-semibold">Open registration later</span>
            <span className="block text-sm text-muted-foreground">Until then, members see a countdown and can't register.</span>
          </span>
          <Switch checked={opensLater} onCheckedChange={setOpensLater} />
        </label>
        {opensLater && (
          <div className="mt-4 space-y-2">
            <Label htmlFor="program-opens">Registration opens (Nigerian time)</Label>
            <Input id="program-opens" type="datetime-local" required value={opensAt} onChange={(event) => setOpensAt(event.target.value)} />
          </div>
        )}
      </div>
      {field("location", "Place", { maxLength: 300, placeholder: "Main Church Hall, Jos" })}

      <div className="space-y-2">
        <p className="text-sm font-medium">Picture (optional)</p>
        {picture ? (
          <div className="relative">
            <img src={picture} alt="" className="aspect-video w-full rounded-2xl object-cover" />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute right-3 top-3"
              aria-label="Remove the picture"
              onClick={() => {
                setImage(null);
                setImageUrl(null);
              }}
            >
              <X />
            </Button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center gap-4 rounded-2xl bg-secondary p-4 transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-sky hover:text-sky-foreground">
            {cover ? (
              <ProgramCover program={{ id: cover.id, image_url: null }} className="h-16 w-16 shrink-0 rounded-xl" />
            ) : (
              <ImagePlus className="h-8 w-8 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0">
              <span className="block font-semibold">Add a picture</span>
              <span className="block text-sm">Without one, the programme gets its own design.</span>
            </span>
            <input
              type="file"
              accept={IMAGE_TYPES}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) setImage({ file, preview: URL.createObjectURL(file) });
              }}
            />
          </label>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Extra questions for people who register</legend>
        {fields.map((item, index) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary p-3">
            <Input
              aria-label={`Question ${index + 1}`}
              placeholder="Shirt size"
              maxLength={200}
              className="min-w-40 flex-1"
              value={item.label}
              onChange={(event) => changeField(item.id, { label: event.target.value })}
            />
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={item.required} onCheckedChange={(required) => changeField(item.id, { required })} />
              Must answer
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove question ${index + 1}`}
              onClick={() => setFields((current) => current.filter((other) => other.id !== item.id))}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={fields.length >= 30}
          onClick={() => setFields((current) => [...current, { id: crypto.randomUUID(), label: "", required: false }])}
        >
          <Plus /> Add a question
        </Button>
      </fieldset>

      <label className="flex items-center justify-between gap-4 rounded-2xl bg-secondary p-4">
        <span>
          <span className="block font-semibold">Show on the site</span>
          <span className="block text-sm text-muted-foreground">Members can see it on the Registration page.</span>
        </span>
        <Switch checked={visible} onCheckedChange={setVisible} />
      </label>

      <Button type="submit" size="lg" className="w-full" disabled={saving || uploading}>
        {uploading ? "Uploading the picture..." : saving ? "Saving..." : program ? "Save changes" : "Create programme"}
      </Button>
    </form>
  );
};
