"use client";

import { useEffect, useState } from "react";
import { Download, FolderHeart, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Toggle } from "@/components/media/studio/controls";
import type { Working } from "@/components/media/studio/useStudio";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { nigeriaDay } from "@/lib/dates";
import { deleteDraft, listDrafts, saveDraft, type Draft } from "@/lib/design/drafts";
import { loadFonts } from "@/lib/design/fonts";
import { makeFile, type FileKind } from "@/lib/design/output";
import { drawDesign, fontsIn } from "@/lib/design/render";
import { formatOf, newElementId } from "@/lib/design/types";

const KINDS = [{ key: "png", label: "PNG" }, { key: "jpg", label: "JPG" }, { key: "pdf", label: "PDF to print" }] as const;

/** Download, share, and the designs kept on this device. */
export const SaveBar = ({ studio, compact = false }: { studio: Working; compact?: boolean }) => {
  const { design, pictures, open: openDesign } = studio;
  const [open, setOpen] = useState<"download" | "saved" | null>(null);
  const [kind, setKind] = useState<FileKind>("png");
  const [large, setLarge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [name, setName] = useState("");
  const format = formatOf(design.format);

  useEffect(() => setCanShare(Boolean(navigator.canShare?.({ files: [new File([], "design.png", { type: "image/png" })] }))), []);
  useEffect(() => {
    if (open === "download") setKind(format.print ? "pdf" : "png");
    if (open === "saved") {
      setName(design.words.headline.slice(0, 50));
      listDrafts().then(setDrafts, () => toast.error("This browser does not keep designs. A private window can cause that."));
    }
    // Only opening the window sets these; later changes to the design don't.
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const make = async (wanted: FileKind) => {
    await loadFonts(fontsIn(design));
    return makeFile(design, pictures, wanted, large, `ybfi-${design.format}-${nigeriaDay()}`);
  };
  const run = async (work: () => Promise<void>, failed?: string) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError") toast.error(failed ?? (error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const download = () => run(async () => {
    const file = await make(kind);
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setOpen(null);
  });
  const share = () => run(async () => navigator.share({ files: [await make("png")] }), "Sharing did not work. Please download the design instead.");
  const keep = () => run(async () => {
    const canvas = document.createElement("canvas");
    drawDesign(canvas, design, pictures, 300);
    await saveDraft({ id: newElementId(), name: name.trim() || "My design", updated: Date.now(), design, thumb: canvas.toDataURL("image/jpeg", 0.8) });
    setDrafts(await listDrafts());
    toast.success("Your design is saved on this device.");
  }, "This design could not be saved. Your device may be full.");

  return (
    <>
      {compact ? (
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" aria-label="My designs" onClick={() => setOpen("saved")}><FolderHeart /></Button>
          <Button size="icon" aria-label="Download or share" onClick={() => setOpen("download")}><Download /></Button>
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => setOpen("download")}><Download /> Download</Button>
          {canShare && <Button variant="outline" disabled={busy} onClick={share}><Share2 /> Share</Button>}
          <Button variant="secondary" onClick={() => setOpen("saved")}><FolderHeart /> My designs</Button>
        </div>
      )}
      <Dialog open={open === "download"} onOpenChange={(on) => setOpen(on ? "download" : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Download your design</DialogTitle>
            <DialogDescription>
              {format.label}, {format.print ? `${Math.round(format.print[0])} by ${Math.round(format.print[1])} mm on paper` : `${format.width} by ${format.height} pixels`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            <Pills label="Kind of file" value={kind} onChange={setKind} items={KINDS} />
            <p className="text-sm text-muted-foreground">{kind === "png" ? "The sharpest picture, for WhatsApp, Instagram and Facebook." : kind === "jpg" ? "A smaller file, quick to send on mobile data." : "One page at its real size. Give this to the printer."}</p>
            {!format.print && <Toggle label="Twice as large" on={large} onChange={setLarge} />}
            <Button size="lg" className="w-full" disabled={busy} onClick={download}>{busy ? "Making the file..." : "Download"}</Button>
            {compact && canShare && <Button size="lg" variant="outline" className="w-full" disabled={busy} onClick={share}><Share2 /> Share</Button>}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={open === "saved"} onOpenChange={(on) => setOpen(on ? "saved" : null)}>
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>My designs</DialogTitle>
            <DialogDescription>They are kept on this device, in this browser. Download the ones you need elsewhere.</DialogDescription>
          </DialogHeader>
          <form className="flex gap-2 pt-2" onSubmit={(event) => { event.preventDefault(); void keep(); }}>
            <Input aria-label="Name of this design" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} className="h-11" />
            <Button type="submit" disabled={busy}>Save this one</Button>
          </form>
          <ul className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-3">
            {drafts.map((draft) => (
              <li key={draft.id} className="space-y-1">
                <button type="button" aria-label={`Open ${draft.name}`} onClick={() => { setOpen(null); void openDesign(draft.design); }} className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-secondary p-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small picture made in this browser */}
                  <img src={draft.thumb} alt="" className="max-h-full max-w-full rounded" />
                </button>
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-sm font-medium">{draft.name}</span>
                  <button type="button" aria-label={`Delete ${draft.name}`} onClick={() => run(async () => { await deleteDraft(draft.id); setDrafts(await listDrafts()); })} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:text-destructive focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
          {!drafts.length && <p className="py-6 text-center text-muted-foreground">Nothing saved yet.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
};
