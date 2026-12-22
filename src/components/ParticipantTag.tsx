"use client";

import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Camera, Download, Loader2, Lock, Palette } from "lucide-react";
import { toast } from "sonner";
import { TagDesignPicker } from "@/components/TagDesignPicker";
import { CoordinatorTag } from "@/components/tags/CoordinatorTag";
import { StandardTag } from "@/components/tags/StandardTag";
import { Button } from "@/components/ui/button";
import { api, uploadFile } from "@/lib/api";
import { formatDayRange } from "@/lib/dates";
import { DEFAULT_ROLE } from "@/lib/participants";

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
  /** Set by an admin. Coordinators have one tag design of their own. */
  isCoordinator?: boolean;
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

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

  const approved = data.tagStatus === "approved";
  const canChooseDesign = Boolean(data.registrationId) && !data.isCoordinator;
  const canDownload = allowDownload ?? approved;
  const face = {
    name: data.name,
    role: data.role?.trim() || DEFAULT_ROLE,
    photo,
    programTitle: data.programTitle,
    when: [data.startDate && formatDayRange(data.startDate, data.endDate), data.location].filter(Boolean).join(" · "),
    participantCode: data.participantCode,
    approved,
  };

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
      <div ref={tagRef} className="w-[350px] max-w-full">
        {data.isCoordinator ? <CoordinatorTag {...face} /> : <StandardTag {...face} design={design} />}
      </div>

      <div className="flex w-[350px] max-w-full flex-wrap gap-3">
        {canChooseDesign && (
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
      {canChooseDesign && (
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
