"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Mic, Play, Sparkles, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { moved } from "@/components/media/FilmPhotos";
import { Pick, Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { CLIP_LEAD, type FilmClip, type Line, MAX_CLIPS, MAX_CLIP_SECONDS, timeLines } from "@/lib/film";
import { type Voice, voiceFromFile, voiceFromMessage } from "@/lib/filmSound";
import type { MessageMoments } from "@/lib/media";
import { clock, readClock } from "@/lib/teachings";
import { cn } from "@/lib/utils";

export interface DraftClip extends FilmClip {
  voice: Voice;
  text: string;
  /** Where it was taken from, so that the words can be asked for. Recordings from the device have none. */
  source: { message: string; from: number; seconds: number } | null;
  writing: boolean;
}

type Change = (change: (clips: DraftClip[]) => DraftClip[]) => void;

const LENGTHS = [10, 15, 20, 30, 45, MAX_CLIP_SECONDS].map((seconds) => ({ key: String(seconds), label: `${seconds} s` }));
const QUICK_SECONDS = 15;
const QUICK_CLIPS = 3;
const OWN_FILE = "file";

const useMoments = () => useQuery({ queryKey: ["media-moments"], queryFn: () => unwrap(api.get<MessageMoments[]>("media/moments")) });

const toClip = (voice: Voice, title: string, speaker: string, message: string | null, at: number): DraftClip => ({
  id: crypto.randomUUID(),
  title,
  speaker,
  voice,
  seconds: voice.seconds,
  lines: [],
  text: "",
  source: message ? { message, from: Math.max(0, at - CLIP_LEAD) + voice.from, seconds: voice.seconds } : null,
  writing: false,
});

/** Asks the AI for the words of a clip and puts them in, unless someone has typed some already. */
async function writeWords(clip: DraftClip, onChange: Change, tell: boolean) {
  if (!clip.source) return;
  const change = (changes: (current: DraftClip) => Partial<DraftClip>) => onChange((all) => all.map((item) => (item.id === clip.id ? { ...item, ...changes(item) } : item)));
  change(() => ({ writing: true }));
  const { data, error } = await api.post<{ lines: Line[] }>("media/voice/words", clip.source);
  const lines = data?.lines.filter((line) => line.at < clip.seconds) ?? [];
  if (error && tell) toast.error(error.message);
  if (!error && !lines.length && tell) toast.error("No clear words were heard. Please type them yourself.");
  change((current) => ({ writing: false, ...(lines.length && (tell || !current.text) ? { lines, text: lines.map((line) => line.text).join("\n") } : {}) }));
}

/** Plays one sound at a time. */
function useSound() {
  const playing = useRef<{ context: AudioContext; source: AudioBufferSourceNode } | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const stop = () => {
    playing.current?.source.stop();
    playing.current?.context.close();
    playing.current = null;
    setCurrent(null);
  };
  const play = (id: string, sound: AudioBuffer, context = new AudioContext()) => {
    stop();
    const source = context.createBufferSource();
    source.buffer = sound;
    source.connect(context.destination);
    source.onended = () => {
      if (playing.current?.source === source) stop();
    };
    source.start();
    playing.current = { context, source };
    setCurrent(id);
  };
  useEffect(() => () => void playing.current?.context.close(), []);
  return { current, play, stop };
}

/** Chooses a point in a message, or in a recording on the device, and how much of it to take. */
const ClipDialog = ({ onAdd, onClose }: { onAdd: (clip: DraftClip) => void; onClose: () => void }) => {
  const { data: messages = [], isPending, isError } = useMoments();
  const [chosen, setChosen] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [time, setTime] = useState("0:00");
  const [length, setLength] = useState("20");
  const [busy, setBusy] = useState<"play" | "add" | null>(null);
  const ready = useRef<{ key: string; voice: Voice } | null>(null);
  const sound = useSound();
  const source = chosen ?? messages[0]?.id ?? OWN_FILE;
  const message = messages.find((item) => item.id === source);
  const at = readClock(time);

  const load = async () => {
    if (at === null) throw new Error("Please write the time as minutes and seconds, such as 12:40.");
    if (!message && !file) throw new Error("Please choose a recording first.");
    const key = [source, file?.name, file?.size, at, length].join("|");
    if (ready.current?.key === key) return ready.current.voice;
    const voice = await (message ? voiceFromMessage(message.id, at, Number(length)) : voiceFromFile(file!, at, Number(length)));
    ready.current = { key, voice };
    return voice;
  };
  const act = async (what: "play" | "add") => {
    if (sound.current && what === "play") return sound.stop();
    // Phones allow sound only when it is asked for by the tap itself, before the clip has arrived.
    const context = what === "play" ? new AudioContext() : null;
    setBusy(what);
    try {
      const voice = await load();
      if (context) sound.play("clip", voice.sound, context);
      else {
        onAdd(toClip(voice, message?.title ?? file!.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), message?.speaker ?? "", message?.id ?? null, at!));
        onClose();
      }
    } catch (error) {
      context?.close();
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-3xl">Take a clip</DialogTitle>
          <DialogDescription>Choose a message, then the point where the pastor should begin.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-6">
          {isPending ? (
            <p className="text-muted-foreground">Loading the messages...</p>
          ) : (
            <div className="space-y-2">
              {isError && <p className="text-destructive">The messages could not be loaded. You can still use a recording on your device.</p>}
              <Label htmlFor="clip-message">Message</Label>
              <Pick
                id="clip-message"
                value={source}
                onChange={(next) => { sound.stop(); setChosen(next); setTime("0:00"); }}
                items={[...messages.map((item) => ({ key: item.id, label: item.title })), { key: OWN_FILE, label: "A recording on my device" }]}
              />
            </div>
          )}
          {source === OWN_FILE && !isPending && (
            <div className="space-y-2">
              <Label htmlFor="clip-file">Recording</Label>
              <Input id="clip-file" type="file" accept="audio/*,video/mp4" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <p className="text-sm text-muted-foreground">For example one you saved from Telegram. It stays on your device.</p>
            </div>
          )}
          {message && message.points.length > 0 && (
            <div>
              <p className="font-semibold">What is taught, and when</p>
              <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto rounded-2xl bg-secondary p-2">
                {message.points.map(([second, thought]) => (
                  <li key={`${second}-${thought}`}>
                    <button
                      type="button"
                      aria-pressed={second === at}
                      onClick={() => { sound.stop(); setTime(clock(second)); }}
                      className={cn("flex w-full gap-3 rounded-xl px-3 py-2 text-left text-sm leading-snug transition-colors", second === at ? "bg-flame text-flame-foreground" : "hover:bg-background")}
                    >
                      <span className="w-12 shrink-0 font-bold tabular-nums">{clock(second)}</span>
                      {thought}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="clip-time">Begin at (minutes and seconds)</Label>
            <Input id="clip-time" inputMode="text" placeholder="12:40" className="max-w-40 tabular-nums" value={time} onChange={(event) => setTime(event.target.value)} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">About how long</p>
            <Pills label="About how long" value={length} onChange={setLength} items={LENGTHS} />
            <p className="text-sm text-muted-foreground">It begins and ends at the nearest pause, so no word is cut.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" variant="outline" disabled={busy !== null || isPending} onClick={() => act("play")}>
              {busy === "play" ? <Loader2 className="animate-spin" /> : sound.current ? <Square /> : <Play />} {busy === "play" ? "Getting it..." : sound.current ? "Stop" : "Listen"}
            </Button>
            <Button size="lg" disabled={busy !== null || isPending} onClick={() => act("add")}>
              {busy === "add" && <Loader2 className="animate-spin" />} Use this clip
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export const FilmVoices = ({ clips, onChange }: { clips: DraftClip[]; onChange: Change }) => {
  const { data: messages = [] } = useMoments();
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState(false);
  const sound = useSound();
  const withPoints = messages.filter((message) => message.points.length > 1);
  const full = clips.length >= MAX_CLIPS;

  const add = (clip: DraftClip) => {
    onChange((all) => [...all, clip]);
    writeWords(clip, onChange, false);
  };
  const change = (id: string, changes: Partial<DraftClip>) => onChange((all) => all.map((item) => (item.id === id ? { ...item, ...changes } : item)));

  /** Takes thoughts from different messages, or from different points when there are few messages. */
  const surprise = async () => {
    setFinding(true);
    const shuffled = <T,>(items: T[]) => items.map((item) => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);
    const order = shuffled(withPoints);
    const count = Math.min(QUICK_CLIPS, MAX_CLIPS - clips.length);
    const used = new Set<string>();
    let failure: Error | null = null;
    let added = 0;
    for (let i = 0; i < count * 2 && added < count; i += 1) {
      const message = order[i % order.length];
      const point = shuffled(message.points).find(([at]) => !used.has(`${message.id}|${at}`));
      if (!point) continue;
      used.add(`${message.id}|${point[0]}`);
      try {
        add(toClip(await voiceFromMessage(message.id, point[0], QUICK_SECONDS), message.title, message.speaker ?? "", message.id, point[0]));
        added += 1;
      } catch (error) {
        failure = error as Error;
      }
    }
    if (!added && failure) toast.error(failure.message);
    setFinding(false);
  };

  return (
    <>
      {clips.length > 0 && (
        <ol className="space-y-4">
          {clips.map((clip, index) => (
            <li key={clip.id} className="space-y-4 rounded-3xl bg-card p-5">
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  aria-label={sound.current === clip.id ? "Stop" : `Listen to clip ${index + 1}`}
                  onClick={() => (sound.current === clip.id ? sound.stop() : sound.play(clip.id, clip.voice.sound))}
                >
                  {sound.current === clip.id ? <Square /> : <Play />}
                </Button>
                <p className="min-w-0 flex-1 font-semibold">Clip {index + 1}, {Math.round(clip.seconds)} seconds</p>
                <Button variant="secondary" size="icon" aria-label="Move earlier" disabled={index === 0} onClick={() => onChange((all) => moved(all, index, -1))}><ArrowUp /></Button>
                <Button variant="secondary" size="icon" aria-label="Move later" disabled={index === clips.length - 1} onClick={() => onChange((all) => moved(all, index, 1))}><ArrowDown /></Button>
                <Button variant="secondary" size="icon" aria-label={`Remove clip ${index + 1}`} onClick={() => { if (sound.current === clip.id) sound.stop(); onChange((all) => all.filter((item) => item.id !== clip.id)); }}><Trash2 /></Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`title-${clip.id}`}>Name on screen</Label>
                  <Input id={`title-${clip.id}`} maxLength={80} value={clip.title} onChange={(event) => change(clip.id, { title: event.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`speaker-${clip.id}`}>Speaker</Label>
                  <Input id={`speaker-${clip.id}`} maxLength={60} placeholder="Pastor's name" value={clip.speaker} onChange={(event) => change(clip.id, { speaker: event.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`words-${clip.id}`}>Words on screen while the pastor speaks</Label>
                <Textarea
                  id={`words-${clip.id}`}
                  rows={4}
                  maxLength={1500}
                  placeholder={clip.writing ? "Writing down what is said..." : "Type what is said, or leave it empty to show only the name."}
                  value={clip.text}
                  onChange={(event) => change(clip.id, { text: event.target.value, lines: timeLines(event.target.value, clip.seconds, clip.lines) })}
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {clip.source && (
                    <Button variant="secondary" disabled={clip.writing} onClick={() => writeWords(clip, onChange, true)}>
                      {clip.writing ? <Loader2 className="animate-spin" /> : <Sparkles />} {clip.writing ? "Writing..." : clip.text ? "Write them again" : "Write them for me"}
                    </Button>
                  )}
                  {clip.text && clip.source && <p className="text-sm text-muted-foreground">AI wrote these. Listen and correct them.</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" disabled={full || finding} onClick={() => { sound.stop(); setAdding(true); }}>
          <Mic /> {clips.length ? "Add another clip" : "Choose a clip"}
        </Button>
        {withPoints.length > 0 && (
          <Button size="lg" variant="outline" disabled={full || finding} onClick={surprise}>
            {finding ? <Loader2 className="animate-spin" /> : <Sparkles />} {finding ? "Finding clips..." : "Pick some for me"}
          </Button>
        )}
      </div>
      {adding && <ClipDialog onAdd={add} onClose={() => setAdding(false)} />}
    </>
  );
};
