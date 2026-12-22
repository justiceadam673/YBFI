"use client";

import { type FormEvent, useState } from "react";
import { ArrowUpRight, Download, Plus, Trash2 } from "lucide-react";
import { copyText } from "@/components/media/Captions";
import { DriveFolders } from "@/components/media/DriveFolders";
import { LoadState, Pick, Pills, useTeamList } from "@/components/media/shared";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DRIVE_KIND, FILE_KINDS, type FileKind, labelOf, type MediaFile } from "@/lib/media";
import { MINISTRY_LOGO } from "@/lib/ministry";

const COLOURS = [
  { name: "Blue", code: "#1024D5", className: "bg-brand text-white" },
  { name: "Gold", code: "#FAB300", className: "bg-flame text-flame-foreground" },
  { name: "Sky", code: "#BCD9FB", className: "bg-sky text-sky-foreground" },
  { name: "Night", code: "#0A0D24", className: "bg-ink text-white" },
];

const BrandKit = () => (
  <section aria-labelledby="brand-heading">
    <h3 id="brand-heading" className="text-3xl font-black tracking-tight md:text-5xl">Brand kit</h3>
    <div className="mt-6 grid gap-4 md:grid-cols-[auto_1fr]">
      <div className="flex items-center gap-5 rounded-3xl bg-card p-5">
        <img src={MINISTRY_LOGO} alt="YBFI logo" className="h-28 w-28 rounded-2xl" />
        <div>
          <p className="text-lg font-bold">Logo</p>
          <p className="text-muted-foreground">Font: Archivo</p>
          <Button asChild variant="secondary" className="mt-3">
            <a href={MINISTRY_LOGO} download="ybfi-logo.jpeg">
              <Download /> Download
            </a>
          </Button>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {COLOURS.map((colour) => (
          <li key={colour.code}>
            <button
              type="button"
              onClick={() => copyText(colour.code, `${colour.code} copied.`)}
              aria-label={`Copy ${colour.name}, ${colour.code}`}
              className={`flex h-full min-h-32 w-full flex-col justify-end rounded-3xl p-5 text-left transition-transform duration-300 hover:scale-[1.03] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary ${colour.className}`}
            >
              <span className="text-lg font-bold">{colour.name}</span>
              <span>{colour.code}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

/** Links to the team's files. The files stay in Drive or wherever they are, so the site's storage is not used up. */
export const Library = () => {
  const { items, isPending, isError, reload, add, remove } = useTeamList<MediaFile>("media_files");
  const [filter, setFilter] = useState<FileKind | "all">("all");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState<FileKind>("photos");
  const [removing, setRemoving] = useState<MediaFile | null>(null);
  const files = items.filter((file) => file.kind !== DRIVE_KIND);
  const shown = files.filter((file) => filter === "all" || file.kind === filter);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ title, url, kind }, { onSuccess: () => { setTitle(""); setUrl(""); } });
  };

  return (
    <div className="space-y-16">
      {!isPending && !isError && (
        <DriveFolders
          folders={items.filter((file) => file.kind === DRIVE_KIND)}
          busy={add.isPending}
          onAdd={(folder, done) => add.mutate({ ...folder, kind: DRIVE_KIND }, { onSuccess: done })}
          onRemove={setRemoving}
        />
      )}

      <section aria-labelledby="files-heading">
        <h3 id="files-heading" className="text-3xl font-black tracking-tight md:text-5xl">Shared files</h3>
        <form onSubmit={submit} className="mt-6 grid gap-4 rounded-3xl bg-secondary p-5 sm:p-6 md:grid-cols-[1fr_1fr_10rem_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="file-title">Name</Label>
            <Input id="file-title" required maxLength={200} placeholder="Camp photos, day 1" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="file-url">Link</Label>
            <Input id="file-url" type="url" required placeholder="https://drive.google.com/..." value={url} onChange={(event) => setUrl(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="file-kind">Type</Label>
            <Pick id="file-kind" value={kind} onChange={setKind} items={FILE_KINDS} />
          </div>
          <Button type="submit" size="lg" disabled={add.isPending}>
            <Plus /> {add.isPending ? "Adding..." : "Add"}
          </Button>
        </form>

        {isPending || isError ? (
          <LoadState isError={isError} onRetry={reload} />
        ) : files.length === 0 ? (
          <p className="py-10 text-xl font-bold">No single files yet. Add the ones the team looks for often.</p>
        ) : (
          <>
            <div className="mt-6">
              <Pills label="Show" value={filter} onChange={setFilter} items={[{ key: "all", label: "All" }, ...FILE_KINDS]} />
            </div>
            {shown.length === 0 && <p className="py-10 text-xl font-bold">Nothing of this type yet.</p>}
            <ul className="mt-4 divide-y-2 divide-border">
              {shown.map((file) => (
                <li key={file.id} className="flex items-center gap-2">
                  <a href={file.url} target="_blank" rel="noopener noreferrer" className="group flex min-w-0 flex-1 items-center gap-4 py-5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xl font-bold leading-snug [overflow-wrap:anywhere] group-hover:text-primary">{file.title}</span>
                      <span className="text-sm text-muted-foreground">
                        {labelOf(FILE_KINDS, file.kind)}, added by {file.added_by}
                      </span>
                    </span>
                    <ArrowUpRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:rotate-45" />
                  </a>
                  <Button variant="secondary" size="icon" className="shrink-0" aria-label={`Remove ${file.title}`} onClick={() => setRemoving(file)}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <BrandKit />

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={remove.isPending}
        title={`Remove "${removing?.title}"?`}
        description="Only the link leaves this list. The file itself stays where it is."
        confirmLabel="Remove link"
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
};
