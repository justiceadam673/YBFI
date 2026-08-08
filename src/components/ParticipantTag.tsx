import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Button } from "@/components/ui/button";
import { Camera, Download, User, Calendar, MapPin, Mail, Phone, Loader2, BadgeCheck, Lock } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export interface ParticipantTagData {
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

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

const ParticipantTag = ({
  data,
  allowUpload = true,
  allowDownload,
}: {
  data: ParticipantTagData;
  allowUpload?: boolean;
  allowDownload?: boolean;
}) => {
  const tagRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(data.photoUrl ?? null);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const role = data.role?.trim() || "Participant";
  const isApproved = data.tagStatus === "approved";
  const canDownload = allowDownload ?? isApproved;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      toast({ title: "Unsupported format", description: "Please upload a JPG, PNG, or WEBP image.", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `participant-photos/${data.participantCode}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("program-images")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data: pub } = supabase.storage.from("program-images").getPublicUrl(path);
      const publicUrl = pub.publicUrl;

      const { error: updateError } = await supabase
        .from("program_registrations")
        .update({ photo_url: publicUrl })
        .eq("participant_code", data.participantCode);
      if (updateError) throw updateError;

      setPhoto(publicUrl);
      toast({ title: "Photo saved", description: "Your tag photo has been saved." });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message || "Could not save photo.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async () => {
    if (!tagRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(tagRef.current, { cacheBust: true, pixelRatio: 3 });
      const link = document.createElement("a");
      link.download = `${data.name.replace(/\s+/g, "-").toLowerCase()}-ybfi-tag.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      toast({ title: "Download failed", description: "Could not generate the tag image. Please try again.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  const dateRange = data.startDate
    ? `${format(new Date(data.startDate), "MMM d")}${data.endDate ? ` – ${format(new Date(data.endDate), "MMM d, yyyy")}` : ""}`
    : "";

  return (
    <div className="flex flex-col items-center gap-5">
      {/* The downloadable tag */}
      <div
        ref={tagRef}
        className="relative w-[350px] overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/15 [text-shadow:0_1px_3px_rgba(2,6,23,0.85)]"
      >
        {/* Program flier background */}
        {data.programImageUrl ? (
          <img
            src={data.programImageUrl}
            alt=""
            crossOrigin="anonymous"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        ) : null}

        {/* Light overlay stack — keeps the flier visible, even in black & white prints */}
        <div className="pointer-events-none absolute inset-0 bg-slate-950/25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/20 to-slate-950/55" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-sky-400/10 blur-3xl" />

        {/* Lanyard notch */}
        <div className="relative mx-auto mt-4 h-2 w-20 rounded-full bg-white/25" />

        {/* header */}
        <div className="relative mt-3 flex items-center justify-between px-6">
          <span className="text-[11px] font-bold uppercase tracking-[0.35em] text-amber-300">YBFI</span>
          <span className="rounded-full border border-amber-300/50 bg-amber-300/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
            {role}
          </span>
        </div>

        <p className="relative mt-2 px-7 text-center font-serif text-[13px] font-medium uppercase tracking-[0.14em] text-white/80 line-clamp-2">
          {data.programTitle}
        </p>

        {/* photo */}
        <div className="relative mt-5 flex justify-center">
          <div className="rounded-full bg-gradient-to-br from-amber-300 via-amber-200 to-sky-300 p-[3px] shadow-[0_10px_35px_-10px_rgba(251,191,36,0.75)]">
            <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-slate-950/70 bg-white/10">
              {photo ? (
                <img src={photo} alt={data.name} crossOrigin="anonymous" className="h-full w-full object-cover" />
              ) : (
                <User className="h-14 w-14 text-white/50" />
              )}
            </div>
          </div>
        </div>

        {/* name */}
        <h3 className="relative mt-4 px-6 text-center font-serif text-[26px] font-bold leading-tight tracking-tight">
          {data.name}
        </h3>
        <div className="relative mx-auto mt-2 h-px w-24 bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />

        {/* details */}
        <div className="relative mt-4 space-y-2 px-7 text-[11px]">
          <div className="flex items-center gap-2 text-white/85">
            <Mail className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">{data.email}</span>
          </div>
          <div className="flex items-center gap-2 text-white/85">
            <Phone className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{data.phone}</span>
          </div>
          {(data.gender || data.denomination) && (
            <div className="flex items-center gap-2 text-white/85">
              <User className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate">{[data.gender, data.denomination].filter(Boolean).join(" • ")}</span>
            </div>
          )}
          {dateRange && (
            <div className="flex items-center gap-2 text-white/85">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{dateRange}</span>
            </div>
          )}
          {data.location && (
            <div className="flex items-center gap-2 text-white/85">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate">{data.location}</span>
            </div>
          )}
        </div>

        {/* unique code */}
        <div className="relative mx-6 mt-5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-center backdrop-blur-sm">
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-amber-300">Participant ID</p>
          <p className="mt-1 font-mono text-xl font-bold tracking-[0.2em]">{data.participantCode}</p>
        </div>

        {/* footer strip */}
        <div className="relative mt-5 flex items-center justify-between bg-gradient-to-r from-amber-400 via-amber-300 to-sky-300 px-6 py-2.5 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-900">
          <span>Young Builders Foundation Intl.</span>
          {data.tagStatus === "approved" && (
            <span className="flex items-center gap-1">
              <BadgeCheck className="h-3 w-3" /> Verified
            </span>
          )}
        </div>
      </div>

      {/* actions */}
      <div className="flex w-[350px] gap-3">
        {allowUpload && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handlePhoto}
            />
            <Button variant="outline" className="flex-1" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Camera className="mr-1 h-4 w-4" />}
              {uploading ? "Uploading..." : photo ? "Change Photo" : "Add Photo"}
            </Button>
          </>
        )}
        <Button className="flex-1" onClick={handleDownload} disabled={downloading || !canDownload}>
          {canDownload ? <Download className="mr-1 h-4 w-4" /> : <Lock className="mr-1 h-4 w-4" />}
          {!canDownload ? "Awaiting Approval" : downloading ? "Saving..." : "Download Tag"}
        </Button>
      </div>
      {!canDownload && (
        <p className="w-[350px] text-center text-xs text-muted-foreground">
          {data.tagStatus === "rejected"
            ? "This registration was rejected. You can register again."
            : "Your tag becomes downloadable once an admin approves your registration."}
        </p>
      )}
    </div>
  );
};

export default ParticipantTag;
