"use client";

import { type ReactNode, useDeferredValue, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, Download } from "lucide-react";
import { toast } from "sonner";
import { LetterheadForm } from "@/components/letters/LetterheadForm";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type Letter, type Letterhead, changedFacts, diffWords, letterText } from "@/lib/letters";
import { TEXT_SIZES, type TextSize } from "@/lib/letterDesign";

const LetterPreview = dynamic(() => import("@/components/letters/LetterPreview"), { ssr: false });

interface LetterEditorProps {
  source: string;
  letter: Letter;
  onLetter: (letter: Letter) => void;
  saved: Letterhead;
  onSaved: (details: Letterhead) => void;
  onBack: () => void;
}

/** Words an old letterhead brings along, which are not worth a warning. */
const PRINTED = "Young Builders Foundation International\nAddress Telephone Phone\nEmail Website Telegram WhatsApp";

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function download(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** The second step: every part can be changed, beside the finished page. */
export const LetterEditor = ({ source, letter, onLetter, saved, onSaved, onBack }: LetterEditorProps) => {
  const [details, setDetails] = useState(saved);
  const [size, setSize] = useState<TextSize>("11");
  const [panel, setPanel] = useState<"letter" | "changes" | "letterhead">("letter");
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);

  // Drawn a moment after the last key press.
  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const { makePdf } = await import("@/components/letters/LetterPdf");
        const file = await makePdf(letter, details, size);
        if (current) setPdf(file);
      } catch (error) {
        console.error("The letter could not be drawn", error);
        if (current) toast.error("The preview could not be made. Check your internet connection, then change any letter to try again.");
      }
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [letter, details, size]);

  const text = useDeferredValue(letterText(letter));
  const facts = useMemo(() => changedFacts(source, text, `${Object.values(saved).join("\n")}\n${PRINTED}`), [source, text, saved]);
  const changes = useMemo(() => diffWords(source, text), [source, text]);
  const change = (part: keyof Letter) => (event: { target: { value: string } }) => onLetter({ ...letter, [part]: event.target.value });
  const name = `YBFI letter${letter.subject || letter.recipient ? ` - ${(letter.subject || letter.recipient.split("\n")[0]).replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 60)}` : ""}`;

  const save = async (kind: "pdf" | "docx") => {
    setBusy(true);
    try {
      // Made afresh, so a change typed just now is never missing.
      const file = kind === "pdf"
        ? await (await import("@/components/letters/LetterPdf")).makePdf(letter, details, size)
        : await (await import("@/lib/letterWord")).makeWord(letter, details, size);
      download(file, `${name}.${kind}`);
    } catch (error) {
      console.error("The letter could not be saved", error);
      toast.error("The file could not be made. Check your internet connection and try again.");
    }
    setBusy(false);
  };

  const line = (part: keyof Letter, label: string, extra?: ReactNode) => (
    <div className="space-y-2">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <Label htmlFor={`letter-${part}`}>{label}</Label>
        {extra}
      </div>
      <Input id={`letter-${part}`} value={letter[part]} onChange={change(part)} />
    </div>
  );
  const area = (part: keyof Letter, label: string, rows: number) => (
    <div className="space-y-2">
      <Label htmlFor={`letter-${part}`}>{label}</Label>
      <Textarea id={`letter-${part}`} rows={rows} value={letter[part]} onChange={change(part)} />
    </div>
  );
  const quick = (label: string, apply: () => void) => (
    <button type="button" onClick={apply} className="font-semibold text-primary underline underline-offset-4">{label}</button>
  );

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
      <div className="min-w-0 space-y-6">
        <Button variant="ghost" className="-ml-4" onClick={onBack}><ArrowLeft /> Back to the original</Button>

        <div role="status" className="rounded-3xl bg-secondary p-5 sm:p-6">
          {facts.missing.length + facts.added.length === 0 ? (
            <p className="font-semibold">Every name, number and link we found in your letter is still there.</p>
          ) : (
            <>
              <p className="font-semibold">Please check these before you send it.</p>
              {facts.missing.length > 0 && <p className="mt-2 [overflow-wrap:anywhere]">In your letter, but not in this one: <strong>{facts.missing.join(", ")}</strong></p>}
              {facts.added.length > 0 && <p className="mt-2 [overflow-wrap:anywhere]">New in this one: <strong>{facts.added.join(", ")}</strong></p>}
            </>
          )}
        </div>

        <Pills
          label="What to work on"
          value={panel}
          onChange={setPanel}
          items={[{ key: "letter", label: "Edit the letter" }, { key: "changes", label: "What changed" }, { key: "letterhead", label: "Contact details" }]}
        />

        {panel === "letter" && (
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              {line("date", "Date", !letter.date && quick("Use today", () => onLetter({ ...letter, date: today() })))}
              {line("reference", "Reference number")}
            </div>
            {area("recipient", "Addressed to", 3)}
            {line("salutation", "Greeting")}
            {line("subject", "Subject")}
            {area("body", "Letter", 16)}
            <p className="text-muted-foreground">Leave an empty line between paragraphs. Start a line with - for a list, or put ** around **bold words**.</p>
            {line("closing", "Closing")}
            <div className="grid gap-5 sm:grid-cols-2">
              {line("signatory", "Signed by", !letter.signatory && saved.signatory && quick("Use the usual name", () => onLetter({ ...letter, signatory: saved.signatory, role: letter.role || saved.role })))}
              {area("role", "Position", 2)}
            </div>
            {area("copies", "Copies or enclosures", 2)}
          </div>
        )}
        {panel === "changes" && (
          <div>
            <p className="mb-4 text-muted-foreground">
              <del className="bg-destructive/15">Crossed out</del> was in your letter. <ins className="bg-flame/40 no-underline">Highlighted</ins> is new.
            </p>
            <p className="whitespace-pre-line rounded-3xl bg-card p-5 leading-relaxed [overflow-wrap:anywhere] sm:p-6">
              {changes.map((piece, index) =>
                piece.kind === "same" ? piece.text : piece.kind === "removed" ? <del key={index} className="bg-destructive/15">{piece.text}</del> : <ins key={index} className="bg-flame/40 no-underline">{piece.text}</ins>
              )}
            </p>
          </div>
        )}
        {panel === "letterhead" && <LetterheadForm details={details} onChange={setDetails} onSaved={onSaved} />}
      </div>

      <div className="order-first min-w-0 space-y-5 lg:sticky lg:top-24 lg:order-none">
        <div className="flex flex-wrap gap-3">
          <Button size="lg" disabled={busy} onClick={() => save("pdf")}><Download /> Download PDF</Button>
          <Button size="lg" variant="outline" disabled={busy} onClick={() => save("docx")}><Download /> Download Word</Button>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Pills label="Text size" value={size} onChange={setSize} items={TEXT_SIZES} />
          <p className="text-muted-foreground" aria-live="polite">{pages === 1 ? "1 page" : `${pages} pages`}</p>
        </div>
        <div className="overflow-hidden rounded-lg shadow-elevated" aria-label="Preview of the letter">
          {pdf ? <LetterPreview file={pdf} onPages={setPages} /> : <div className="flex aspect-[210/297] items-center justify-center bg-white text-slate-600">Drawing your letter...</div>}
        </div>
      </div>
    </div>
  );
};
