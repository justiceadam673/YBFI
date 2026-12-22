"use client";

import { useAuth } from "@/hooks/useAuth";
import { api, uploadFile } from "@/lib/api";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import { Plus, Loader2, Trash2, Mic, Search, Square, ArrowUpRight, NotebookPen } from "lucide-react";
import { format } from "date-fns";
import { NotesDialog } from "@/components/messages/NotesDialog";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { PageFrame } from "@/components/site/PageFrame";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { toast } from "@/hooks/use-toast";
import { formatDay } from "@/lib/dates";
import { clock } from "@/lib/teachings";
import { cn } from "@/lib/utils";
import { isNewRecording, TELEGRAM_CHANNEL, type TelegramRecording } from "@/lib/telegram";

const dayOneTakeover = "/audio/day-1-takeover.mp3";
const dayTwoFaith = "/audio/day-2-faith-seminar.mp3";
const dayThreeGospel = "/audio/day-3-gospel-seminar.mp3";

type Message = {
  id: string;
  title: string;
  audio_url: string;
  date: string;
  speaker: string | null;
  is_voice_note: boolean;
};

const ITEMS_PER_PAGE = 10;

/* ─── Add Message Dialog ─── */
function AddMessageDialog({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [title, setTitle] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setTitle("");
    setSpeaker("");
    setDate("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleAdd = async () => {
    if (uploading) return;
    if (!title || !date || !file) {
      toast({ title: "Please fill all fields and select an audio file", variant: "destructive" });
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      const { data: url, error: upErr } = await uploadFile(file, "message", { onProgress: setProgress });
      if (upErr) {
        toast({ title: "Upload error", description: upErr.message, variant: "destructive" });
        return;
      }
      const { error } = await api.post("messages", { title, date, audio_url: url, speaker: speaker || null, is_voice_note: false });
      if (error) {
        toast({ title: "Error adding message", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Message added", description: "GospelBuddy will listen to it and learn from it." });
        reset();
        setOpen(false);
        onAdded();
      }
    } catch (err: any) {
      toast({ title: "Something went wrong", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button size="lg">
          <Plus /> Add a message
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-3xl">Add a message</DialogTitle>
        </DialogHeader>
          <div className="space-y-4">
            <Input aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input aria-label="Speaker" placeholder="Speaker" value={speaker} onChange={(e) => setSpeaker(e.target.value)} />
            <Input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Input ref={fileRef} aria-label="Audio file" type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Button size="lg" onClick={handleAdd} className="w-full" disabled={uploading}>
              {uploading && <Loader2 className="animate-spin" />}
              {uploading ? `Uploading... ${progress}%` : "Add the message"}
            </Button>
          </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Record Voice Note Dialog ─── */
function RecordVoiceNoteDialog({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const reset = () => {
    setTitle("");
    setSpeaker("");
    setRecording(false);
    setAudioBlob(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Safari records mp4, other browsers webm.
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      setRecording(true);
      setElapsed(0);
      timerRef.current = window.setInterval(() => setElapsed((p) => p + 1), 1000);
    } catch {
      toast({ title: "Microphone access denied", description: "Please allow microphone access to record.", variant: "destructive" });
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const handleSave = async () => {
    if (!title || !audioBlob) {
      toast({ title: "Please add a title and record audio", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const name = audioBlob.type.includes("mp4") ? "voice-note.m4a" : "voice-note.webm";
      const { data: url, error: upErr } = await uploadFile(audioBlob, "message", { name });
      if (upErr) {
        toast({ title: "Upload error", description: upErr.message, variant: "destructive" });
        return;
      }
      const today = new Date().toISOString().split("T")[0];
      const { error } = await api.post("messages", { title, date: today, audio_url: url, speaker: speaker || null, is_voice_note: true });
      if (error) {
        toast({ title: "Error saving voice note", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Voice note saved!" });
        reset();
        setOpen(false);
        onAdded();
      }
    } catch (err: any) {
      toast({ title: "Something went wrong", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <Mic /> Record a voice note
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-3xl">Record a voice note</DialogTitle>
        </DialogHeader>
          <div className="space-y-4">
            <Input aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input aria-label="Speaker" placeholder="Speaker" value={speaker} onChange={(e) => setSpeaker(e.target.value)} />

            {/* Recording controls */}
            <div className="flex flex-col items-center gap-4 py-5">
              {recording ? (
                <>
                  <div className="flex items-center gap-3">
                    <span className="h-4 w-4 animate-pulse rounded-full bg-destructive" />
                    <span className="type-massive text-6xl tabular-nums">{formatTime(elapsed)}</span>
                  </div>
                  <Button variant="destructive" size="lg" onClick={stopRecording}>
                    <Square /> Stop
                  </Button>
                </>
              ) : audioBlob ? (
                <>
                  <audio controls src={audioUrl!} className="w-full rounded-lg" />
                  <Button variant="outline" onClick={() => { setAudioBlob(null); if (audioUrl) URL.revokeObjectURL(audioUrl); setAudioUrl(null); }}>
                    Record again
                  </Button>
                </>
              ) : (
                <Button type="button" size="lg" variant="secondary" onClick={startRecording}>
                  <Mic /> Start recording
                </Button>
              )}
            </div>

            <Button size="lg" onClick={handleSave} className="w-full" disabled={saving || !audioBlob}>
              {saving && <Loader2 className="animate-spin" />}
              {saving ? "Saving..." : "Save the voice note"}
            </Button>
          </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── One message ─── */
function MessageRow({ message, index, startAt, onDeleted }: { message: Message; index: number; startAt?: number; onDeleted: () => void }) {
  const { isAdmin } = useAuth();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const linked = startAt !== undefined;

  useEffect(() => {
    if (startAt === undefined || !audioRef.current) return;
    audioRef.current.scrollIntoView({ block: "center" });
    // The browser keeps this position until the recording is ready to play.
    if (startAt > 0) audioRef.current.currentTime = startAt;
  }, [startAt]);

  const remove = async () => {
    setDeleting(true);
    const { error } = await api.remove(`messages/${message.id}`);
    setDeleting(false);
    if (error) {
      toast({ title: "The message was not deleted", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Message deleted" });
    setAsking(false);
    onDeleted();
  };

  return (
    <Rise as="li" index={index} className={cn("rounded-3xl bg-card p-5 sm:p-8", linked && "outline outline-4 outline-flame")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] md:text-3xl">{message.title}</h3>
          <p className="mt-2 text-muted-foreground">
            {[message.speaker, formatDay(message.date), message.is_voice_note && "Voice note"].filter(Boolean).join(" · ")}
          </p>
        </div>
        {isAdmin && (
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="icon" title="What GospelBuddy knows" aria-label={`What GospelBuddy knows about ${message.title}`} onClick={() => setShowNotes(true)}>
              <NotebookPen />
            </Button>
            <Button variant="secondary" size="icon" aria-label={`Delete ${message.title}`} onClick={() => setAsking(true)}>
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      {startAt ? <p className="mt-4 font-semibold">Press play to listen from {clock(startAt)}.</p> : null}
      <audio ref={audioRef} controls className="mt-5 w-full" preload="metadata" src={message.audio_url} aria-label={message.title}>
        Your browser does not support the audio element.
      </audio>
      {showNotes && <NotesDialog message={message} onClose={() => setShowNotes(false)} />}
      <ConfirmDialog
        open={asking}
        destructive
        busy={deleting}
        title={`Delete "${message.title}"?`}
        description="The recording is removed from the site for everyone. You can't undo this."
        confirmLabel="Delete message"
        onConfirm={remove}
        onClose={() => setAsking(false)}
      />
    </Rise>
  );
}

/* ─── Recordings on Telegram ─── */
function TelegramRecordings({ recordings }: { recordings: TelegramRecording[] }) {
  return (
    <section className="mb-16" aria-labelledby="telegram-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="telegram-heading" className="text-4xl font-black tracking-tight md:text-6xl">Latest on Telegram</h2>
        <a
          href={`https://t.me/${TELEGRAM_CHANNEL}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Open the channel
        </a>
      </div>
      <ul className="mt-6 divide-y-2 divide-foreground border-y-2 border-foreground">
        {recordings.map((recording) => (
          <li key={recording.post}>
            <a href={recording.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 py-5">
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-bold leading-snug transition-colors md:text-2xl [overflow-wrap:anywhere] group-hover:text-primary">
                  {recording.title}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {[recording.speaker, format(new Date(recording.posted_at), "d MMMM yyyy")].filter(Boolean).join(", ")}
                </span>
              </span>
              {isNewRecording(recording) && (
                <span className="rounded-full bg-flame px-3 py-1 text-sm font-bold text-flame-foreground">New</span>
              )}
              <ArrowUpRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:rotate-45" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ─── Main Page ─── */
const Messages = ({ recordings }: { recordings: TelegramRecording[] }) => {
  const { isAdmin } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [speakerFilter, setSpeakerFilter] = useState("");
  // GospelBuddy links to one message, and to a moment in it: /messages?play=<id>&at=<seconds>
  const params = useSearchParams();
  const linkedId = params.get("play");
  const linkedAt = Math.max(0, Math.floor(Number(params.get("at")) || 0));

  const fetchMessages = useCallback(async () => {
    const { data } = await api.get<Message[]>("messages");
    if (data) setMessages(data);
  }, []);

  useEffect(() => {
    const position = messages.findIndex((m) => m.id === linkedId);
    if (position >= 0) setCurrentPage(Math.floor(position / ITEMS_PER_PAGE) + 1);
  }, [messages, linkedId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const filtered = speakerFilter
    ? messages.filter(
        (m) =>
          m.speaker?.toLowerCase().includes(speakerFilter.toLowerCase()) ||
          m.title.toLowerCase().includes(speakerFilter.toLowerCase())
      )
    : messages;

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [speakerFilter]);

  return (
    <PageFrame
      title="Messages"
      intro="Seminars, trainings and words of encouragement for young builders."
      colour="bg-sky text-sky-foreground"
      actions={
        isAdmin && (
          <div className="flex flex-wrap gap-3">
            <AddMessageDialog onAdded={fetchMessages} />
            <RecordVoiceNoteDialog onAdded={fetchMessages} />
          </div>
        )
      }
    >
            {recordings.length > 0 && <TelegramRecordings recordings={recordings} />}

            <h2 className="text-4xl font-black tracking-tight md:text-6xl">Listen here</h2>
            <div className="relative mt-6">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Search messages"
                placeholder="Search by title or speaker"
                value={speakerFilter}
                onChange={(e) => setSpeakerFilter(e.target.value)}
                className="pl-12"
              />
            </div>

            {paginated.length === 0 ? (
              <p className="py-12 text-xl font-bold">{speakerFilter ? "No message matches your search." : "The first message is on its way."}</p>
            ) : (
              <>
                <ul className="mt-6 space-y-4">
                  {paginated.map((message, index) => (
                    <MessageRow key={message.id} message={message} index={index} startAt={message.id === linkedId ? linkedAt : undefined} onDeleted={fetchMessages} />
                  ))}
                </ul>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-10">
                    <Pagination>
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            className={safePage <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                          />
                        </PaginationItem>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <PaginationItem key={page}>
                            <PaginationLink
                              isActive={page === safePage}
                              onClick={() => setCurrentPage(page)}
                              className="cursor-pointer"
                            >
                              {page}
                            </PaginationLink>
                          </PaginationItem>
                        ))}
                        <PaginationItem>
                          <PaginationNext
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            className={safePage >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  </div>
                )}
              </>
            )}
    </PageFrame>
  );
};

export default Messages;
