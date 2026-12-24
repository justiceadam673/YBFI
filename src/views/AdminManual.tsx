"use client";

import { type FormEvent, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminPage } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { CHAPTER_CHARS, readingMinutes, readTranscript, SUBJECTS, writeTranscript, type ChapterDraft, type ManualDesk, type Recording, type Subject } from "@/lib/manual";
import { cn } from "@/lib/utils";

const DESK_KEY = ["manual-desk"];
const NO_RECORDING = "none";

type Line = ManualDesk["chapters"][number];

const ChapterForm = ({ chapter, text: startText, recordings, onSaved }: { chapter: Line | null; text: string; recordings: Recording[]; onSaved: () => Promise<unknown> }) => {
  const queryClient = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState(chapter?.message_id ?? NO_RECORDING);
  const [subject, setSubject] = useState<Subject>(chapter?.subject ?? SUBJECTS[0]);
  const [title, setTitle] = useState(chapter?.title ?? "");
  const [speaker, setSpeaker] = useState(chapter?.speaker ?? "");
  const [intro, setIntro] = useState(chapter?.intro ?? "");
  const [link, setLink] = useState(chapter?.audio_link ?? "");
  const [text, setText] = useState(startText);
  const chosen = recordings.find((item) => item.id === recording);
  const paragraphs = readTranscript(text);

  const load = useMutation({
    mutationFn: (id: string) => unwrap(api.get<{ text: string }>(`manual/recordings/${id}`)),
    onSuccess: (loaded) => setText(loaded.text),
    onError: (error) => toast.error(error.message),
  });
  const ask = useMutation({
    mutationFn: async (id: string) => {
      await unwrap(api.post(`manual/recordings/${id}`, {}));
      await queryClient.invalidateQueries({ queryKey: DESK_KEY });
    },
    onSuccess: () => toast.success("This recording is next. You can close this and come back later."),
    onError: (error) => toast.error(error.message),
  });
  const save = useMutation({
    mutationFn: async () => {
      const body = { subject, title, speaker, intro, message_id: chosen?.id ?? null, audio_link: chosen ? null : link, text };
      await unwrap(chapter ? api.put(`manual/desk/${chapter.id}`, body) : api.post("manual/desk", body));
      await onSaved();
    },
    onSuccess: () => toast.success(chapter ? "The chapter is saved." : "The chapter is saved as a draft. Billionaires can't see it yet."),
    onError: (error) => toast.error(error.message),
  });

  const choose = (id: string) => {
    setRecording(id);
    const next = recordings.find((item) => item.id === id);
    if (!next) return;
    // Follows the recording, unless someone typed their own.
    if (!title || title === chosen?.title) setTitle(next.title);
    if (!speaker || speaker === chosen?.speaker) setSpeaker(next.speaker ?? "");
    // Never writes over text that is already there.
    if (next.text === "ready" && !text.trim()) load.mutate(id);
  };
  const openFile = async (chosenFile: File | undefined) => {
    if (!chosenFile) return;
    if (chosenFile.size > CHAPTER_CHARS * 4) return void toast.error("This file is too large. Choose a plain text file.");
    // Joined at once, so that it can be read and corrected here.
    setText(writeTranscript(readTranscript(await chosenFile.text())));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      <div className="space-y-2">
        <Label htmlFor="chapter-recording">Recording</Label>
        <Select value={recording} onValueChange={choose}>
          <SelectTrigger id="chapter-recording">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_RECORDING}>Not on the Messages page</SelectItem>
            {recordings.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.title}
                {{ ready: " (text ready)", waiting: " (being written down)", failed: "", none: "" }[item.text]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {chosen && chosen.text !== "ready" && (
          <div className="flex flex-wrap items-center gap-3 pt-1" role="status">
            <p className="min-w-0 flex-1 basis-64 text-muted-foreground">
              {
                {
                  waiting: "The site is writing this recording down. It can take a while.",
                  failed: "The site could not write this recording down. You can try again, or bring your own text.",
                  none: "The site has not written this recording down yet.",
                }[chosen.text]
              }
            </p>
            {chosen.text !== "waiting" && (
              <Button type="button" size="sm" disabled={ask.isPending} onClick={() => ask.mutate(chosen.id)}>
                {ask.isPending ? "Asking..." : chosen.text === "failed" ? "Try again" : "Write this one down first"}
              </Button>
            )}
          </div>
        )}
      </div>
      {!chosen && (
        <div className="space-y-2">
          <Label htmlFor="chapter-link">Link to the audio, such as on Telegram (optional)</Label>
          <Input id="chapter-link" type="url" placeholder="https://" maxLength={1000} value={link} onChange={(event) => setLink(event.target.value)} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="chapter-subject">Subject</Label>
        <Select value={subject} onValueChange={(value) => setSubject(value as Subject)}>
          <SelectTrigger id="chapter-subject">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SUBJECTS.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="chapter-title">Title</Label>
          <Input id="chapter-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="chapter-speaker">Speaker (optional)</Label>
          <Input id="chapter-speaker" maxLength={200} value={speaker} onChange={(event) => setSpeaker(event.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="chapter-intro">What this chapter is about (optional)</Label>
        <Textarea id="chapter-intro" rows={2} maxLength={2000} value={intro} onChange={(event) => setIntro(event.target.value)} />
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="chapter-text">Text of the teaching</Label>
          <div className="flex flex-wrap gap-2">
            {chosen?.text === "ready" && (
              <Button type="button" size="sm" variant="secondary" disabled={load.isPending || Boolean(text.trim())} onClick={() => load.mutate(chosen.id)}>
                {load.isPending ? "Loading..." : "Use the site's text"}
              </Button>
            )}
            <Button type="button" size="sm" variant="secondary" onClick={() => file.current?.click()}>
              <FileUp /> Open a text file
            </Button>
          </div>
        </div>
        <input
          ref={file}
          type="file"
          accept=".txt,.md,text/plain"
          className="hidden"
          aria-label="Text file"
          onChange={(event) => {
            void openFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <Textarea id="chapter-text" required rows={18} maxLength={CHAPTER_CHARS} className="leading-relaxed" value={text} onChange={(event) => setText(event.target.value)} />
        <p className="text-sm text-muted-foreground">
          Leave an empty line between paragraphs. A time such as [12:40] at the start of a paragraph lets billionaires play the recording from there.
          {paragraphs.length > 0 && ` ${paragraphs.length} ${paragraphs.length === 1 ? "paragraph" : "paragraphs"}, about ${readingMinutes(paragraphs)} min to read.`}
        </p>
      </div>
      <p className="rounded-2xl bg-sky p-4 text-sky-foreground">Text made by software has mistakes. Read it through, check the Bible references, and take out people's names and private stories.</p>
      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Saving..." : chapter ? "Save the chapter" : "Save as a draft"}
      </Button>
    </form>
  );
};

/** Loads the text before the form opens, so that nothing typed is ever replaced. */
const EditChapter = ({ chapter, recordings, onSaved }: { chapter: Line; recordings: Recording[]; onSaved: () => Promise<unknown> }) => {
  const { data, error } = useQuery({ queryKey: ["manual-text", chapter.id], queryFn: () => unwrap(api.get<Pick<ChapterDraft, "text">>(`manual/desk/${chapter.id}`)), gcTime: 0, staleTime: Infinity });
  if (error) return <p>{error.message}</p>;
  if (!data) return <p className="text-muted-foreground">Loading the text...</p>;
  return <ChapterForm chapter={chapter} text={data.text} recordings={recordings} onSaved={onSaved} />;
};

const AdminManual = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<{ chapter: Line | null } | null>(null);
  const [asking, setAsking] = useState<{ kind: "publish" | "delete"; chapter: Line } | null>(null);
  const { data, isError, refetch } = useQuery({
    queryKey: DESK_KEY,
    queryFn: () => unwrap(api.get<ManualDesk>("manual/desk")),
    refetchInterval: (query) => (query.state.data?.recordings.some((recording) => recording.text === "waiting") ? 20_000 : false),
  });
  const reload = () => queryClient.invalidateQueries({ queryKey: DESK_KEY });

  const act = useMutation({
    mutationFn: async (action: { kind: "publish" | "hide" | "delete"; id: string } | { kind: "order"; ids: string[] }) => {
      if (action.kind === "order") await unwrap(api.put("manual/desk", { ids: action.ids }));
      else if (action.kind === "delete") await unwrap(api.remove(`manual/desk/${action.id}`));
      else await unwrap(api.patch(`manual/desk/${action.id}`, { published: action.kind === "publish" }));
      await reload();
    },
    onSuccess: (_, { kind }) => {
      setAsking(null);
      if (kind !== "order") toast.success({ publish: "Billionaires can read this chapter now.", hide: "Billionaires can't see this chapter any more.", delete: "The chapter is deleted." }[kind]);
    },
    onError: (error) => {
      setAsking(null);
      toast.error(error.message);
    },
  });
  const move = (index: number, by: number) => {
    const ids = data!.chapters.map((chapter) => chapter.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    act.mutate({ kind: "order", ids });
  };

  return (
    <AdminPage
      title="Manual"
      intro="Turn teachings into chapters of the learning manual in Billionaire's Corner. In each subject, billionaires read them in this order and write a report on each."
      actions={
        data && (
          <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => setOpen({ chapter: null })}>
            <Plus /> New chapter
          </Button>
        )
      }
    >
      {isError ? (
        <div className="py-16">
          <p className="text-lg">We could not load the manual.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <p className="py-16 text-lg text-muted-foreground">Loading the manual...</p>
      ) : data.chapters.length === 0 ? (
        <p className="py-16 text-3xl font-extrabold">There are no chapters yet. Add the first one.</p>
      ) : (
        <ol className="space-y-4">
          {data.chapters.map((chapter, index) => (
            <li key={chapter.id} className="flex flex-wrap items-center gap-4 rounded-3xl bg-card p-5 sm:p-6">
              <div className="flex flex-col gap-1">
                <Button variant="secondary" size="icon" aria-label={`Move ${chapter.title} up`} disabled={data.chapters[index - 1]?.subject !== chapter.subject || act.isPending} onClick={() => move(index, -1)}>
                  <ArrowUp />
                </Button>
                <Button variant="secondary" size="icon" aria-label={`Move ${chapter.title} down`} disabled={data.chapters[index + 1]?.subject !== chapter.subject || act.isPending} onClick={() => move(index, 1)}>
                  <ArrowDown />
                </Button>
              </div>
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-bold text-primary">{chapter.subject}</p>
                <h2 className="text-xl font-extrabold [overflow-wrap:anywhere] sm:text-2xl">{chapter.title}</h2>
                {chapter.speaker && <p>{chapter.speaker}</p>}
                <p className="mt-2 flex flex-wrap items-center gap-3">
                  <span className={cn("rounded-full px-3 py-1 text-sm font-bold", chapter.published ? "bg-brand text-white" : "bg-flame text-flame-foreground")}>{chapter.published ? "In the manual" : "Draft"}</span>
                  <span className="text-muted-foreground">
                    {chapter.reports} {chapter.reports === 1 ? "report" : "reports"}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button aria-label={`Correct ${chapter.title}`} onClick={() => setOpen({ chapter })}>
                  <Pencil /> Read and correct
                </Button>
                {chapter.published ? (
                  <Button variant="outline" disabled={act.isPending} aria-label={`Take ${chapter.title} out of the manual`} onClick={() => act.mutate({ kind: "hide", id: chapter.id })}>
                    Take out
                  </Button>
                ) : (
                  <Button variant="outline" aria-label={`Put ${chapter.title} in the manual`} onClick={() => setAsking({ kind: "publish", chapter })}>
                    Put in the manual
                  </Button>
                )}
                {chapter.reports === 0 && (
                  <Button variant="secondary" size="icon" aria-label={`Delete ${chapter.title}`} onClick={() => setAsking({ kind: "delete", chapter })}>
                    <Trash2 />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="max-w-4xl" onInteractOutside={(event) => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-3xl">{open?.chapter ? "Read and correct" : "New chapter"}</DialogTitle>
            <DialogDescription>{open?.chapter ? "Changes show to billionaires as soon as you save, if the chapter is in the manual." : "Choose a recording or bring your own text. It stays a draft until you put it in the manual."}</DialogDescription>
          </DialogHeader>
          {open &&
            data &&
            (open.chapter ? (
              <EditChapter chapter={open.chapter} recordings={data.recordings} onSaved={() => reload().then(() => setOpen(null))} />
            ) : (
              <ChapterForm chapter={null} text="" recordings={data.recordings} onSaved={() => reload().then(() => setOpen(null))} />
            ))}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={asking !== null}
        title={asking ? (asking.kind === "publish" ? `Put ${asking.chapter.title} in the manual?` : `Delete ${asking.chapter.title}?`) : ""}
        description={asking?.kind === "publish" ? "Everyone in Billionaire's Corner can read it. Do this after someone has read the whole text and taken out names and private stories." : "The corrected text is deleted and can't be brought back. The recording stays."}
        confirmLabel={asking?.kind === "publish" ? "Put it in the manual" : "Delete the chapter"}
        destructive={asking?.kind === "delete"}
        busy={act.isPending}
        onConfirm={() => asking && act.mutate({ kind: asking.kind, id: asking.chapter.id })}
        onClose={() => setAsking(null)}
      />
    </AdminPage>
  );
};

export default AdminManual;
