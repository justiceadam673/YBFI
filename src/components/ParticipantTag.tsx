"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { BadgeCheck, Camera, Download, Loader2, Lock, Palette } from "lucide-react";
import { toast } from "sonner";
import { TagArtwork } from "@/components/TagArtwork";
import { TagDesignPicker } from "@/components/TagDesignPicker";
import { TagQrCode } from "@/components/TagQrCode";
import { Button } from "@/components/ui/button";
import { api, uploadFile } from "@/lib/api";
import { formatDayRange } from "@/lib/dates";
import { MINISTRY_LOGO, MINISTRY_NAME, ministryLinks } from "@/lib/ministry";
import { tagArtFor } from "@/lib/tagDesigns";

/** Shrinks text until it fits within maxHeight, so long names and roles stay fully visible. */
function useAutoFitText<Element extends HTMLElement>(text: string, maxPx: number, minPx: number, maxHeight: number) {
  const ref = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const element = ref.current;
      if (!element) return;
      // Reduced-motion styles give everything a tiny transition, which would make each measurement one step old.
      element.style.transition = "none";
      let size = maxPx;
      element.style.fontSize = `${size}px`;
      while (size > minPx && (element.scrollHeight > maxHeight || element.scrollWidth > element.clientWidth)) {
        size -= 1;
        element.style.fontSize = `${size}px`;
      }
    };
    fit();
    // Letters change width once the site's font has loaded.
    let current = true;
    document.fonts?.ready.then(() => current && fit());
    return () => {
      current = false;
    };
  }, [text, maxPx, minPx, maxHeight]);

  return ref;
}

export interface ParticipantTagData {
  registrationId?: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination?: string | null;
  programTitle: string;
  programImageUrl?: string | null;
  startDate?: string;
  endDate?: string;
  location?: string | null;
  participantCode: string;
  photoUrl?: string | null;
  role?: string | null;
  tagStatus?: string | null;
  /** The number of the design this person chose. Without one, their ID decides. */
  tagDesign?: number | null;
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
};

interface ParticipantTagProps {
  data: ParticipantTagData;
  allowUpload?: boolean;
  allowDownload?: boolean;
  /** Called after a new photo or design is saved. */
  onSaved?: () => void;
}

const ParticipantTag = ({ data, allowUpload = true, allowDownload, onSaved }: ParticipantTagProps) => {
  const tagRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(data.photoUrl ?? null);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setPhoto(data.photoUrl ?? null), [data.photoUrl]);
  const [design, setDesign] = useState<number | null>(data.tagDesign ?? null);
  const [choosing, setChoosing] = useState(false);
  const [savingDesign, setSavingDesign] = useState(false);
  useEffect(() => setDesign(data.tagDesign ?? null), [data.tagDesign]);

  const role = data.role?.trim() || "Participant";
  const approved = data.tagStatus === "approved";
  const canDownload = allowDownload ?? approved;
  const art = useMemo(() => tagArtFor(data.participantCode, design), [data.participantCode, design]);
  const { base, onBase, accent, onAccent } = art.palette;

  const roleRef = useAutoFitText<HTMLParagraphElement>(role, 17, 11, 44);
  const codeRef = useAutoFitText<HTMLParagraphElement>(data.participantCode, 23, 12, 36);
  const nameRef = useAutoFitText<HTMLHeadingElement>(data.name, 40, 17, 82);
  const titleRef = useAutoFitText<HTMLParagraphElement>(data.programTitle, 27, 14, 66);

  const dates = data.startDate ? formatDayRange(data.startDate, data.endDate) : null;

  const savePhoto = async (file: File) => {
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WEBP picture.");
      return;
    }
    if (!data.registrationId) {
      toast.error("Please open this tag again and retry.");
      return;
    }
    setUploading(true);
    const { data: url, error: uploadError } = await uploadFile(file, "tag-photo");
    const { error } = uploadError ? { error: uploadError } : await api.patch(`registrations/${data.registrationId}`, { photo_url: url });
    setUploading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setPhoto(url);
    toast.success("Your photo is on the tag.");
    onSaved?.();
  };

  const chooseDesign = async (next: number | null) => {
    setSavingDesign(true);
    const { error } = await api.patch(`registrations/${data.registrationId}`, { tag_design: next });
    setSavingDesign(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDesign(next);
    setChoosing(false);
    tagRef.current?.scrollIntoView({ block: "start" });
    toast.success("The new design is on the tag.");
    onSaved?.();
  };

  const download = async () => {
    if (!tagRef.current) return;
    setDownloading(true);
    try {
      const link = document.createElement("a");
      link.href = await toPng(tagRef.current, { cacheBust: true, pixelRatio: 3 });
      link.download = `${data.name.trim().replace(/\s+/g, "-").toLowerCase()}-ybfi-tag.png`;
      link.click();
    } catch {
      toast.error("The tag picture could not be made. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-5">
      <div
        ref={tagRef}
        className="relative w-[350px] max-w-full overflow-hidden rounded-[28px]"
        style={{ backgroundColor: base, color: onBase }}
      >
        {/* The slot for a lanyard */}
        <div className="mx-auto mt-4 h-3 w-16 rounded-full bg-white shadow-[inset_0_0_0_2px_rgb(10_13_36/0.15)]" />
        <div className="flex items-center gap-3 px-6 pb-4 pt-4">
          <img src={MINISTRY_LOGO} alt="" className="h-12 w-12 shrink-0 rounded-xl" />
          <p className="text-[15px] font-extrabold leading-tight [font-stretch:110%]">{MINISTRY_NAME}</p>
        </div>

        <div className="relative flex h-[236px] items-center justify-center overflow-hidden">
          <TagArtwork art={art} />
          <div
            className="relative flex h-[192px] w-[192px] items-center justify-center overflow-hidden"
            style={{ backgroundColor: accent, color: onAccent, border: `8px solid ${base}`, borderRadius: art.photoShape }}
          >
            {photo ? (
              <img src={photo} alt={data.name} crossOrigin="anonymous" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="type-massive text-[72px]">
                {initials(data.name)}
              </span>
            )}
          </div>
        </div>

        <div className="px-6 pb-5 pt-5">
          <h3 ref={nameRef} className="font-black leading-none tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
            {data.name}
          </h3>
          <p ref={roleRef} className="mt-2 font-bold leading-tight [overflow-wrap:anywhere]">
            {role}
          </p>
        </div>

        <div className="px-6 py-4" style={{ backgroundColor: accent, color: onAccent }}>
          <p ref={titleRef} className="font-black leading-[1.1] tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
            {data.programTitle}
          </p>
          {(dates || data.location) && (
            <p className="mt-2 text-[13px] font-semibold leading-snug [overflow-wrap:anywhere]">
              {[dates, data.location].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <div className="px-6 pb-6 pt-5">
          <div className="flex items-center gap-4 rounded-2xl bg-white p-3 text-[#0a0d24]">
            <TagQrCode code={data.participantCode} className="h-[76px] w-[76px] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold">Participant ID</p>
              <p ref={codeRef} className="whitespace-nowrap font-black leading-tight tabular-nums">
                {data.participantCode}
              </p>
              {approved && (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-bold">
                  <BadgeCheck className="h-4 w-4" /> Approved
                </p>
              )}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px] leading-snug">
            {ministryLinks.map((link) => (
              <div key={link.label} className="contents">
                <dt>{link.label}</dt>
                <dd className="font-bold [overflow-wrap:anywhere]">{link.handle}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="flex w-[350px] max-w-full flex-wrap gap-3">
        {data.registrationId && (
          <Button variant="secondary" className="w-full" onClick={() => setChoosing(true)}>
            <Palette /> Choose a design
          </Button>
        )}
        {allowUpload && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="hidden"
              aria-label="Tag photo"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) savePhoto(file);
              }}
            />
            <Button variant="secondary" className="flex-1" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="animate-spin" /> : <Camera />}
              {uploading ? "Uploading..." : photo ? "Change photo" : "Add your photo"}
            </Button>
          </>
        )}
        <Button className="flex-1" onClick={download} disabled={downloading || !canDownload}>
          {canDownload ? <Download /> : <Lock />}
          {!canDownload ? "Waiting for approval" : downloading ? "Saving..." : "Download tag"}
        </Button>
      </div>
      {!canDownload && (
        <p className="w-[350px] max-w-full text-center text-sm text-muted-foreground">
          You can download your tag once an admin approves your registration.
        </p>
      )}
      {data.registrationId && (
        <TagDesignPicker
          open={choosing}
          onOpenChange={setChoosing}
          participantCode={data.participantCode}
          design={design}
          saving={savingDesign}
          onChoose={chooseDesign}
        />
      )}
    </div>
  );
};

export default ParticipantTag;
