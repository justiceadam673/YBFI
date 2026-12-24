"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Download, Link2, Loader2, Pause, Play, Sparkles, Undo2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Pills } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { compose, FEELINGS, type Feeling } from "@/lib/compose";
import { downloadFile } from "@/lib/deliver";
import { SONGS, type SongKey } from "@/lib/film";
import { songAddress, songFromFile, songFromLink, type SongSound } from "@/lib/filmSound";
import { freshSeed, makeSong, type NewSong } from "@/lib/songMaker";
import { clock, readClock } from "@/lib/teachings";
import { cn } from "@/lib/utils";

/** A song the team added itself, and the second at which it begins in the video. */
export interface OwnSong {
  name: string;
  file: File;
  from: number;
  sound: SongSound;
}

interface FilmSongsProps {
  song: SongKey;
  onChoose: (key: SongKey) => void;
  own: OwnSong | null;
  onOwn: (own: OwnSong) => void;
  fresh: NewSong | null;
  /** The song that the generator made before the latest one. */
  before: NewSong["recipe"] | null;
  onFresh: (song: NewSong) => void;
}

/** The generator, the songs of the site, and a song from the device or from a link. */
export const FilmSongs = ({ song, onChoose, own, onOwn, fresh, before, onFresh }: FilmSongsProps) => {
  const player = useRef<HTMLAudioElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [playing, setPlaying] = useState<SongKey | null>(null);
  const [busy, setBusy] = useState<"file" | "link" | "start" | "new" | null>(null);
  const [feeling, setFeeling] = useState<Feeling>(fresh?.recipe.feeling ?? "glad");
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState("");
  const [start, setStart] = useState(clock(own?.from ?? 0));
  const address = useRef("");
  useEffect(() => () => URL.revokeObjectURL(address.current), []);

  const listen = (key: SongKey) => {
    const audio = player.current!;
    if (playing === key) return audio.pause();
    URL.revokeObjectURL(address.current);
    const file = key === "own" ? own!.file : key === "new" ? fresh!.file : null;
    address.current = file ? URL.createObjectURL(file) : "";
    audio.src = file ? address.current : songAddress(key);
    if (key === "own") audio.currentTime = own!.from;
    setPlaying(key);
    audio.play().catch(() => {
      setPlaying(null);
      toast.error("The song could not be played.");
    });
  };

  const makeNew = async (recipe: NewSong["recipe"]) => {
    player.current?.pause();
    setBusy("new");
    try {
      onFresh(await makeSong(recipe));
      setFeeling(recipe.feeling);
    } catch (error) {
      console.error(error);
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const add = async (what: "file" | "link" | "start", get: () => Promise<{ file: File; name: string; from: number }>) => {
    player.current?.pause();
    setBusy(what);
    try {
      const { file, name, from } = await get();
      onOwn({ file, name, from, sound: await songFromFile(file, from) });
      setStart(clock(from));
      if (what === "link") {
        setAsking(false);
        setLink("");
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const fromDevice = (file: File) => add("file", async () => ({ file, name: file.name, from: 0 }));
  const fromLink = (event: FormEvent) => {
    event.preventDefault();
    add("link", async () => {
      const file = await songFromLink(link);
      return { file, name: file.name, from: 0 };
    });
  };
  const beginAt = (event: FormEvent) => {
    event.preventDefault();
    add("start", async () => {
      const from = readClock(start);
      if (from === null) throw new Error("Please write the time as minutes and seconds, such as 0:45.");
      return { file: own!.file, name: own!.name, from };
    });
  };

  const items: { key: SongKey; label: string; mood: string }[] = [
    ...(fresh ? [{ key: "new" as const, label: fresh.name, mood: "Your new song" }] : []),
    ...(own ? [{ key: "own" as const, label: own.name.replace(/\.[a-z\d]{2,4}$/i, ""), mood: "Your own song" }] : []),
    ...SONGS,
    { key: "none", label: "No song", mood: "Only the pastor's voice" },
  ];

  return (
    <>
      <div className="space-y-4 rounded-3xl bg-card p-5">
        <p className="text-lg font-bold">Make a new song</p>
        <Pills label="Feeling of the new song" value={feeling} onChange={setFeeling} items={FEELINGS} />
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={busy !== null} onClick={() => makeNew({ feeling, seed: freshSeed() })}>
            {busy === "new" ? <Loader2 className="animate-spin" /> : <Sparkles />} {busy === "new" ? "Making your song..." : fresh ? "Make another song" : "Make a new song"}
          </Button>
          {fresh && (
            <Button size="lg" variant="outline" onClick={() => downloadFile(fresh.file)}>
              <Download /> Save this song
            </Button>
          )}
        </div>
        {before && (
          <Button variant="ghost" disabled={busy !== null} onClick={() => makeNew(before)}>
            <Undo2 /> Bring back {compose(before.feeling, before.seed).name}
          </Button>
        )}
        <p className="text-sm text-muted-foreground">Every song is new and yours to use. It is music without singing. Save a song you like, because it goes away when you close the page.</p>
      </div>

      <input
        ref={input}
        type="file"
        accept="audio/*,video/mp4"
        aria-label="Song from my device"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) fromDevice(file);
          event.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="lg" variant="outline" disabled={busy !== null} onClick={() => input.current?.click()}>
          {busy === "file" ? <Loader2 className="animate-spin" /> : <Upload />} {busy === "file" ? "Opening..." : "Song from my device"}
        </Button>
        <Button size="lg" variant="outline" aria-expanded={asking} disabled={busy !== null} onClick={() => setAsking(!asking)}>
          <Link2 /> Song from a link
        </Button>
      </div>
      {asking && (
        <form onSubmit={fromLink} className="space-y-3 rounded-3xl bg-card p-5">
          <Label htmlFor="film-song-link">Link to the song</Label>
          <Input id="film-song-link" type="text" inputMode="url" autoComplete="off" required maxLength={2000} placeholder="https://" value={link} onChange={(event) => setLink(event.target.value)} />
          <p className="text-sm text-muted-foreground">Google Drive, Dropbox or a link that ends in .mp3 works. YouTube, Spotify, Boomplay and Audiomack do not give out their songs.</p>
          <Button type="submit" disabled={busy !== null}>
            {busy === "link" && <Loader2 className="animate-spin" />} {busy === "link" ? "Getting the song..." : "Get the song"}
          </Button>
        </form>
      )}
      <p className="text-sm text-muted-foreground">Use only songs you have permission for. Instagram and YouTube may mute others.</p>

      <audio ref={player} onPause={() => setPlaying(null)} onEnded={() => setPlaying(null)} />
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key} className={cn("flex items-center gap-3 rounded-2xl p-3 transition-colors duration-300", item.key === song ? "bg-foreground text-background" : "bg-card")}>
            {item.key !== "none" && (
              <button
                type="button"
                aria-label={playing === item.key ? `Stop ${item.label}` : `Hear ${item.label}`}
                onClick={() => listen(item.key)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-flame text-flame-foreground transition-transform duration-300 hover:scale-105 [&_svg]:size-4"
              >
                {playing === item.key ? <Pause /> : <Play />}
              </button>
            )}
            <button type="button" aria-pressed={item.key === song} onClick={() => onChoose(item.key)} className="min-h-11 min-w-0 flex-1 text-left">
              <span className="block truncate font-bold">{item.label}</span>
              <span className="block text-sm opacity-75">{item.mood}</span>
            </button>
          </li>
        ))}
      </ul>
      {own && song === "own" && (
        <form onSubmit={beginAt} className="space-y-2">
          <Label htmlFor="film-song-start">Begin your song at (minutes and seconds)</Label>
          <div className="flex gap-2">
            <Input id="film-song-start" className="max-w-32 tabular-nums" value={start} onChange={(event) => setStart(event.target.value)} />
            <Button type="submit" variant="secondary" disabled={busy !== null || readClock(start) === own.from}>
              {busy === "start" ? "Setting..." : "Set"}
            </Button>
          </div>
        </form>
      )}
    </>
  );
};
