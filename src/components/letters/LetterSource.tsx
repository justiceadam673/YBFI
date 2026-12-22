"use client";

import { type DragEvent, type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FileUp, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { LETTER_FILES, readLetterFile } from "@/lib/letterFile";
import { arrangeLetter, type Letter, type Letterhead, LETTER_LEVELS, type LetterLevel, MAX_LETTER } from "@/lib/letters";
import { cn } from "@/lib/utils";

interface LetterSourceProps {
  text: string;
  onText: (text: string) => void;
  letterhead: Letterhead;
  onLetter: (letter: Letter) => void;
}

/** The first step: the letter comes in as a file or pasted text, and goes out in its parts. */
export const LetterSource = ({ text, onText, letterhead, onLetter }: LetterSourceProps) => {
  const [level, setLevel] = useState<LetterLevel>("correct");
  const [request, setRequest] = useState("");
  const [step, setStep] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const read = async (file: File | undefined) => {
    if (!file || step) return;
    setStep("Reading the file...");
    try {
      const found = (await readLetterFile(file, setStep)).trim();
      if (!found) throw new Error("There is no text in this file.");
      onText(found);
      toast.success("Your letter is in. Check the text below.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "This file could not be read.");
    }
    setStep(null);
  };
  const layOut = () => onLetter(arrangeLetter(text, letterhead));
  const edit = useMutation({
    mutationFn: () => unwrap(api.post<Letter>("letters/edit", { text, level, request })),
    onSuccess: onLetter,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (level === "layout") layOut();
    else edit.mutate();
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void read(event.dataTransfer.files[0]);
  };

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-2 lg:items-start">
      <div className="space-y-6">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={cn(
            "flex cursor-pointer flex-col items-start gap-4 rounded-3xl p-6 transition-colors duration-300 focus-within:outline focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-primary sm:p-8",
            dragging ? "bg-flame text-flame-foreground" : "bg-brand text-white"
          )}
        >
          <FileUp className="h-10 w-10" />
          <span className="text-3xl font-black tracking-tight" aria-live="polite">{step ?? "Upload a letter"}</span>
          <span className="text-lg">Word, PDF, text file or a clear photo. You can also drop it here.</span>
          <input
            type="file"
            accept={LETTER_FILES}
            disabled={Boolean(step)}
            className="sr-only"
            onChange={(event) => {
              void read(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <div className="space-y-2">
          <Label htmlFor="letter-text" className="text-xl font-bold">Or type or paste it</Label>
          <Textarea id="letter-text" required minLength={20} rows={14} value={text} onChange={(event) => onText(event.target.value)} placeholder={"Dear Pastor John,\n\nWe are glad to invite you..."} />
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <p className="mb-3 text-xl font-bold">How much should change?</p>
          <Pills label="How much should change" value={level} onChange={setLevel} items={LETTER_LEVELS} />
          <p className="mt-3 text-muted-foreground">{LETTER_LEVELS.find((item) => item.key === level)!.hint}</p>
        </div>
        {level !== "layout" && (
          <div className="space-y-2">
            <Label htmlFor="letter-request" className="text-xl font-bold">Anything else to change? (optional)</Label>
            <Textarea id="letter-request" rows={3} maxLength={1000} value={request} onChange={(event) => setRequest(event.target.value)} placeholder="For example: address it to Mr. and Mrs. Yusuf" />
          </div>
        )}
        <Button type="submit" size="lg" disabled={edit.isPending || Boolean(step)}>
          <Sparkles /> {edit.isPending ? "Working on it..." : "Make the YBFI letter"}
        </Button>
        {edit.isError && (
          <div role="alert" className="rounded-3xl bg-secondary p-5">
            <p>{edit.error.message}</p>
            <Button type="button" variant="outline" className="mt-3" onClick={layOut}>Continue without AI</Button>
          </div>
        )}
        {level !== "layout" && text.length > MAX_LETTER && <p>This letter is too long for the AI helper. Choose Layout only, or shorten it.</p>}
        <p className="text-muted-foreground">
          {level === "layout" ? "The letter stays on this device." : "The text is sent to Google's AI to be edited. Choose Layout only for a confidential letter."} Photos and scans are always read by Google's AI. YBFI does not store your letters.
        </p>
      </div>
    </form>
  );
};
