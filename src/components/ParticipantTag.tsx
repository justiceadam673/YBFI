"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { BadgeCheck, Camera, Download, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { TagArtwork } from "@/components/TagArtwork";
import { Button } from "@/components/ui/button";
import { api, uploadFile } from "@/lib/api";
import { formatDayRange } from "@/lib/dates";
import { makeTagArt } from "@/lib/tagArt";

/** Shrinks text until it fits within maxHeight, so long names and roles stay fully visible. */
function useAutoFitText<Element extends HTMLElement>(text: string, maxPx: number, minPx: number, maxHeight: number) {
  const ref = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const element = ref.current;
      if (!element) return;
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
  onPhotoSaved?: () => void;
}

const ParticipantTag = ({ data, allowUpload = true, allowDownload, onPhotoSaved }: ParticipantTagProps) => {
  const tagRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(data.photoUrl ?? null);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setPhoto(data.photoUrl ?? null), [data.photoUrl]);

  const role = data.role?.trim() || "Participant";
  const approved = data.tagStatus === "approved";
  const canDownload = allowDownload ?? approved;
  const art = useMemo(() => makeTagArt(data.participantCode), [data.participantCode]);
  const { base, onBase, accent, onAccent } = art.palette;

  const roleRef = useAutoFitText<HTMLParagraphElement>(role, 22, 11, 52);
  const codeRef = useAutoFitText<HTMLParagraphElement>(data.participantCode, 25, 14, 40);
  const nameRef = useAutoFitText<HTMLHeadingElement>(data.name, 42, 17, 84);

  const details = [
    data.startDate && { label: "Date", value: formatDayRange(data.startDate, data.endDate) },
    data.location && { label: "Place", value: data.location },
    data.phone && { label: "Phone", value: data.phone },
    data.denomination && { label: "Church", value: data.denomination },
  ].filter((item): item is { label: string; value: string } => Boolean(item));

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
    onPhotoSaved?.();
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
        <div className="relative flex h-[290px] items-end justify-center overflow-hidden">
          <TagArtwork art={art} />
          {/* The slot for a lanyard */}
          <div className="absolute left-1/2 top-4 h-3 w-16 -translate-x-1/2 rounded-full bg-white" />
          <div
            className="relative mb-6 flex h-[196px] w-[196px] items-center justify-center overflow-hidden rounded-[44px]"
            style={{ backgroundColor: accent, color: onAccent, border: `8px solid ${base}` }}
          >
            {photo ? (
              <img src={photo} alt={data.name} crossOrigin="anonymous" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="type-massive text-[84px]">
                {initials(data.name)}
              </span>
            )}
          </div>
        </div>

        <div className="relative px-6 py-3 text-center" style={{ backgroundColor: accent, color: onAccent }}>
          <p ref={roleRef} className="font-extrabold leading-tight [overflow-wrap:anywhere]">
            {role}
          </p>
        </div>

        <div className="relative px-6 pb-6 pt-5">
          <h3 ref={nameRef} className="font-black leading-none tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
            {data.name}
          </h3>
          <p className="mt-3 text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{data.programTitle}</p>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] leading-snug">
            {details.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt>{item.label}</dt>
                <dd className="font-bold [overflow-wrap:anywhere]">{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 rounded-2xl bg-white px-4 py-3 text-[#0a0d24]">
            <p className="text-[11px] font-semibold">Participant ID</p>
            <p ref={codeRef} className="whitespace-nowrap font-black leading-tight tabular-nums tracking-wide">{data.participantCode}</p>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-[11px] font-bold">
            <span>Young Builders Foundation Intl.</span>
            {approved && (
              <span className="flex shrink-0 items-center gap-1">
                <BadgeCheck className="h-4 w-4" /> Approved
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex w-[350px] max-w-full flex-wrap gap-3">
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
    </div>
  );
};

export default ParticipantTag;
