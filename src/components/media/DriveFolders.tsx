"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, ExternalLink, FolderPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { copyText } from "@/components/media/Captions";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { driveFolderId, type MediaFile } from "@/lib/media";

interface DriveFoldersProps {
  folders: MediaFile[];
  busy: boolean;
  onAdd: (folder: { title: string; url: string }, done: () => void) => void;
  onRemove: (folder: MediaFile) => void;
}

/** The ministry's Drive folders, opened inside the page. Google decides who may see and change what is in them. */
export const DriveFolders = ({ folders, busy, onAdd, onRemove }: DriveFoldersProps) => {
  const { isAdmin } = useAuth();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  // The first folder that was added is the main one.
  const ordered = [...folders].reverse();
  const open = ordered.find((folder) => folder.id === openId) ?? ordered[0];

  const copyEmails = useMutation({
    mutationFn: () => unwrap(api.get<{ email: string | null; media_team: boolean }[]>("users")),
    onSuccess: (people) => {
      const emails = people.filter((person) => person.media_team && person.email).map((person) => person.email);
      if (!emails.length) return void toast.error("Nobody is on the media team yet. Add people in Manage users.");
      return copyText(emails.join(", "), emails.length === 1 ? "1 email copied." : `${emails.length} emails copied.`);
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onAdd({ title, url }, () => {
      setTitle("");
      setUrl("");
      setAdding(false);
    });
  };

  return (
    <section aria-labelledby="drive-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 id="drive-heading" className="text-3xl font-black tracking-tight md:text-5xl">Our Drive</h3>
        {open && (
          <Button variant="secondary" aria-expanded={adding} onClick={() => setAdding((current) => !current)}>
            <FolderPlus /> Add a folder
          </Button>
        )}
      </div>

      {(adding || !open) && (
        <form onSubmit={submit} className="mt-6 grid gap-4 rounded-3xl bg-secondary p-5 sm:p-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          {!open && <p className="text-lg md:col-span-3">Paste the link of the Google Drive folder that holds the audio, photos and videos. The whole team will find it here.</p>}
          <div className="space-y-2">
            <Label htmlFor="drive-title">Name</Label>
            <Input id="drive-title" required maxLength={200} placeholder="Media Drive" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="drive-url">Folder link</Label>
            <Input id="drive-url" type="url" required placeholder="https://drive.google.com/drive/folders/..." value={url} onChange={(event) => setUrl(event.target.value)} />
          </div>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Adding..." : "Add the folder"}
          </Button>
        </form>
      )}

      {open && (
        <>
          <div className="mt-6">
            {ordered.length > 1 && <Pills label="Drive folder" value={open.id} onChange={setOpenId} items={ordered.map((folder) => ({ key: folder.id, label: folder.title }))} />}
          </div>
          <div className="mt-4 overflow-hidden rounded-3xl bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-brand p-5 text-white">
              <p className="min-w-0 text-2xl font-extrabold [overflow-wrap:anywhere]">{open.title}</p>
              <div className="flex gap-2">
                <Button asChild className="bg-flame text-flame-foreground hover:bg-flame/85">
                  <a href={open.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink /> Open in Drive
                  </a>
                </Button>
                <Button size="icon" className="bg-white/15 text-white hover:bg-white hover:text-brand" aria-label={`Remove ${open.title}`} onClick={() => onRemove(open)}>
                  <Trash2 />
                </Button>
              </div>
            </div>
            {/* Google's page is always light, so its background is too. */}
            <iframe
              key={open.id}
              src={`https://drive.google.com/embeddedfolderview?id=${driveFolderId(open.url)}#list`}
              title={`Files in ${open.title}`}
              loading="lazy"
              className="h-[28rem] w-full bg-white"
            />
          </div>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            If the files don't show, press Open in Drive and sign in with your Google account. To add files, your Google email must be an Editor of the folder.
          </p>
        </>
      )}

      {isAdmin && open && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl bg-secondary p-5">
          <p className="min-w-0 flex-1 basis-72">
            <strong>For admins:</strong> copy the team's emails, press Open in Drive, then Share, and paste them in as Editor.
          </p>
          <Button variant="outline" disabled={copyEmails.isPending} onClick={() => copyEmails.mutate()}>
            <Copy /> Copy the team's emails
          </Button>
        </div>
      )}
    </section>
  );
};
