"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Pills } from "@/components/media/shared";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { PLATFORMS, TONES } from "@/lib/media";

const choices = <T extends string>(items: readonly T[]) => items.map((item) => ({ key: item, label: item }));

export const copyText = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Copying did not work. Please select the text and copy it.");
  }
};

/** Three caption ideas for a post, written by the AI helper. */
export const Captions = () => {
  const [about, setAbout] = useState("");
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("WhatsApp");
  const [tone, setTone] = useState<(typeof TONES)[number]>("Warm");
  const write = useMutation({
    mutationFn: () => unwrap(api.post<{ captions: string[] }>("media/caption", { about, platform, tone })),
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    write.mutate();
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
      <form onSubmit={submit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="caption-about" className="text-xl font-bold">What is the post about?</Label>
          <Textarea
            id="caption-about"
            required
            rows={6}
            minLength={5}
            maxLength={2000}
            placeholder="Say what is happening, when, where and who it is for."
            value={about}
            onChange={(event) => setAbout(event.target.value)}
          />
        </div>
        <Pills label="Where it is posted" value={platform} onChange={setPlatform} items={choices(PLATFORMS)} />
        <Pills label="Tone" value={tone} onChange={setTone} items={choices(TONES)} />
        <Button type="submit" size="lg" disabled={write.isPending}>
          <Sparkles /> {write.isPending ? "Writing..." : write.data ? "Write three more" : "Write three captions"}
        </Button>
      </form>
      <div aria-live="polite">
        {write.data ? (
          <>
            <ul className="space-y-4">
              {write.data.captions.map((caption, index) => (
                <Rise as="li" key={caption} index={index} className="rounded-3xl bg-card p-5 sm:p-6">
                  <p className="whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{caption}</p>
                  <Button variant="secondary" className="mt-4" onClick={() => copyText(caption, "Caption copied.")}>
                    <Copy /> Copy
                  </Button>
                </Rise>
              ))}
            </ul>
            <p className="mt-4 text-muted-foreground">AI wrote these. Check dates, names and Bible references before you post.</p>
          </>
        ) : (
          <p className="rounded-3xl bg-secondary p-6 text-lg sm:p-8">Your captions appear here, ready to copy.</p>
        )}
      </div>
    </div>
  );
};
