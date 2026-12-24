"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { type DraftPhoto, FilmPhotos } from "@/components/media/FilmPhotos";
import { FilmPlayer } from "@/components/media/FilmPlayer";
import { FilmSongs, type OwnSong } from "@/components/media/FilmSongs";
import { type DraftClip, FilmVoices } from "@/components/media/FilmVoices";
import { Pills, Step } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDayRange, nigeriaDay } from "@/lib/dates";
import { canShareFile, downloadFile, shareFile } from "@/lib/deliver";
import { barOf, FILM_FORMATS, type FilmFormat, layOut, MAX_FILM_SECONDS, SONG_LEVELS, type SongKey, type SongLevel } from "@/lib/film";
import type { FilmParts } from "@/lib/filmDraw";
import { FilmStopped, saveFilm } from "@/lib/filmExport";
import { loadSong, mixFilm } from "@/lib/filmSound";
import type { NewSong } from "@/lib/songMaker";
import { MINISTRY_LOGO, ministryLinks } from "@/lib/ministry";
import type { Program } from "@/lib/programs";
import { clock } from "@/lib/teachings";
import { cn } from "@/lib/utils";

interface Draft {
  photos: DraftPhoto[];
  clips: DraftClip[];
  title: string;
  subtitle: string;
  ending: string;
  format: FilmFormat;
  song: SongKey;
  level: SongLevel;
  own: OwnSong | null;
  /** The latest song of the generator, and the one before it. */
  fresh: NewSong | null;
  before: NewSong["recipe"] | null;
}

const EMPTY: Draft = { photos: [], clips: [], title: "Building a generation on faith.", subtitle: "", ending: "Join the family", format: "story", song: "rise-and-build", level: "normal", own: null, fresh: null, before: null };

/** The team moves between the tools while it works, so the draft outlives this one. It is gone when the page is closed. */
let kept = EMPTY;

const handleOf = (label: string) => ministryLinks.find((link) => link.label === label)?.handle ?? "";
const LINKS = { website: handleOf("Website"), telegram: `Telegram: ${handleOf("Telegram")}` };

/** Turns pictures, clips of the messages and a song into a finished video, on the person's own device. */
export const FilmMaker = () => {
  const [draft, setDraft] = useState(kept);
  const [family, setFamily] = useState<string | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [made, setMade] = useState<{ file: File; url: string; parts: FilmParts } | null>(null);
  const [canShare, setCanShare] = useState(false);
  const work = useRef<AbortController | null>(null);
  const mixed = useRef<{ parts: FilmParts; level: SongLevel; sound: Promise<AudioBuffer> } | null>(null);
  const { photos, clips, title, subtitle, ending, format, song, level, own, fresh, before } = draft;
  /** The song that the person brought or had made, when that is the one they chose. */
  const special = song === "own" ? own : song === "new" ? fresh : null;
  const set = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const changePhotos = useCallback((change: (photos: DraftPhoto[]) => DraftPhoto[]) => setDraft((current) => ({ ...current, photos: change(current.photos) })), []);
  const changeClips = useCallback((change: (clips: DraftClip[]) => DraftClip[]) => setDraft((current) => ({ ...current, clips: change(current.clips) })), []);
  const size = FILM_FORMATS.find((item) => item.key === format)!;
  const { data: programs = [] } = useQuery({ queryKey: ["programs"], queryFn: () => unwrap(api.get<Program[]>("programs")) });
  const today = nigeriaDay();
  const upcoming = programs.filter((program) => program.end_date.slice(0, 10) >= today).slice(0, 3);

  useEffect(() => {
    kept = draft;
  }, [draft]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setLogo(image);
    image.src = MINISTRY_LOGO;
    const all = getComputedStyle(document.body).fontFamily;
    // A canvas draws with a fallback font unless the real one, the first in the list, has arrived.
    Promise.allSettled([600, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${all.split(",")[0]}`))).then(() => setFamily(all));
    setCanShare(canShareFile("video.mp4", "video/mp4"));
    return () => work.current?.abort();
  }, []);

  const parts = useMemo<FilmParts | null>(() => {
    if (!family) return null;
    const plan = { title, subtitle, ending, photos, clips, bar: song === "new" && fresh ? fresh.bar : barOf(song) };
    return { plan, film: layOut(plan), pictures: new Map(photos.map((photo) => [photo.id, photo.picture])), levels: clips.map((clip) => clip.voice.levels), logo, family, links: LINKS };
  }, [family, logo, photos, clips, title, subtitle, ending, song, special]);

  // A finished video no longer shows what is on the page once something is changed.
  const finished = made && made.parts === parts ? made : null;
  useEffect(() => () => {
    if (made) URL.revokeObjectURL(made.url);
  }, [made]);

  const sound = useCallback(() => {
    if (!parts) throw new Error("The video is not ready yet.");
    if (mixed.current?.parts === parts && mixed.current.level === level) return mixed.current.sound;
    const { under } = SONG_LEVELS.find((item) => item.key === level)!;
    const mix = (async () => {
      const music = song === "none" ? null : special ? special.sound : await loadSong(song);
      return mixFilm(parts.film, clips.map((clip) => clip.voice), music, under);
    })();
    mixed.current = { parts, level, sound: mix };
    mix.catch(() => (mixed.current = null));
    return mix;
  }, [parts, level, song, special, clips]);

  const make = async () => {
    if (!parts) return;
    const control = new AbortController();
    work.current = control;
    setProgress(0);
    try {
      const video = await saveFilm(parts, await sound(), size, setProgress, control.signal);
      const file = new File([video], `ybfi-video-${format}-${today}.mp4`, { type: "video/mp4" });
      setMade({ file, url: URL.createObjectURL(file), parts });
      toast.success("Your video is ready.");
    } catch (error) {
      if (!(error instanceof FilmStopped)) {
        console.error(error);
        toast.error((error as Error).message || "The video could not be made. Please try again with fewer pictures.");
      }
    } finally {
      setProgress(null);
    }
  };

  const seconds = parts?.film.seconds ?? 0;
  const tooLong = seconds > MAX_FILM_SECONDS;
  const making = progress !== null;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start">
      <div className="rounded-3xl bg-secondary p-4 sm:p-8 lg:sticky lg:top-24 lg:order-2">
        {finished ? (
          <video src={finished.url} controls playsInline className="mx-auto max-h-[60svh] max-w-full rounded-xl shadow-elevated" />
        ) : (
          parts && <FilmPlayer parts={parts} size={size} sound={sound} busy={making} />
        )}
        <div className="mt-5" aria-live="polite">
          {making ? (
            <div className="space-y-3">
              <div role="progressbar" aria-label="Making the video" aria-valuenow={Math.round(progress * 100)} className="h-4 overflow-hidden rounded-full bg-background">
                <div className="h-full origin-left rounded-full bg-flame transition-transform" style={{ transform: `scaleX(${progress})` }} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">Making your video, {Math.round(progress * 100)}%. Keep this page open.</p>
                <Button variant="outline" onClick={() => work.current?.abort()}>Stop</Button>
              </div>
            </div>
          ) : finished ? (
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={() => downloadFile(finished.file)}><Download /> Download</Button>
              {canShare && <Button size="lg" variant="outline" onClick={() => shareFile(finished.file)}><Share2 /> Share</Button>}
              <Button size="lg" variant="ghost" onClick={() => setMade(null)}>Keep editing</Button>
            </div>
          ) : (
            <div className="text-center">
              <Button size="lg" onClick={make} disabled={!parts || !photos.length || tooLong}>
                <Clapperboard /> Make the video
              </Button>
              <p className={cn("mt-3 text-sm", tooLong ? "font-semibold text-destructive" : "text-muted-foreground")}>
                {tooLong
                  ? `This is ${clock(seconds)}. A video can be up to ${clock(MAX_FILM_SECONDS)}, so please take out a clip or some pictures.`
                  : photos.length
                    ? "It is made on your device and is not uploaded."
                    : "Add at least one picture to make the video."}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-12">
        <Step title="1. Pictures" intro="Tap a picture to give it big words. Pictures without words play while the pastor speaks.">
          <FilmPhotos photos={photos} onChange={changePhotos} />
        </Step>
        <Step title="2. The pastor's voice" intro="Take clips from any point in our messages. Each one plays over your pictures.">
          <FilmVoices clips={clips} onChange={changeClips} />
        </Step>
        <Step title="3. Song" intro="Have a new song made, use one of your own, or take one of the six made for YBFI. It turns down while the pastor speaks.">
          <FilmSongs song={song} onChoose={(key) => set({ song: key })} own={own} onOwn={(next) => set({ own: next, song: "own" })} fresh={fresh} before={before} onFresh={(next) => set({ fresh: next, before: fresh?.recipe ?? null, song: "new" })} />
          {clips.length > 0 && song !== "none" && (
            <div className="space-y-2 pt-2">
              <p className="text-sm font-medium">Song while the pastor speaks</p>
              <Pills label="Song while the pastor speaks" value={level} onChange={(next) => set({ level: next })} items={SONG_LEVELS} />
            </div>
          )}
        </Step>
        <Step title="4. Words">
          {upcoming.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {upcoming.map((program) => (
                <Button key={program.id} variant="secondary" className="max-w-full" onClick={() => set({ title: program.title.slice(0, 90), subtitle: [formatDayRange(program.start_date, program.end_date), program.location].filter(Boolean).join(", ").slice(0, 120), ending: "Come and build with us" })}>
                  <span className="truncate">{program.title}</span>
                </Button>
              ))}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="film-title">Title</Label>
            <Textarea id="film-title" rows={2} maxLength={90} value={title} onChange={(event) => set({ title: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="film-subtitle">Small line under it</Label>
            <Input id="film-subtitle" maxLength={120} placeholder="A date, a place or a Bible reference" value={subtitle} onChange={(event) => set({ subtitle: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="film-ending">Last words</Label>
            <Input id="film-ending" maxLength={50} value={ending} onChange={(event) => set({ ending: event.target.value })} />
          </div>
        </Step>
        <Step title="5. Shape">
          <Pills label="Shape" value={format} onChange={(next) => set({ format: next })} items={FILM_FORMATS} />
        </Step>
      </div>
    </div>
  );
};
