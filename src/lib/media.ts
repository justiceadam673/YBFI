/** What the media team's workspace is made of. The server checks saved values against the same lists. */
export const STAGES = [
  { key: "idea", label: "Ideas" },
  { key: "doing", label: "In progress" },
  { key: "review", label: "To check" },
  { key: "posted", label: "Posted" },
] as const;

export const TASK_KINDS = [
  { key: "flyer", label: "Flyer" },
  { key: "video", label: "Video" },
  { key: "photos", label: "Photos" },
  { key: "audio", label: "Audio" },
  { key: "post", label: "Post" },
  { key: "stream", label: "Live stream" },
  { key: "other", label: "Other" },
] as const;

export const CREW = [
  { key: "camera", label: "Camera" },
  { key: "sound", label: "Sound" },
  { key: "projection", label: "Projection" },
  { key: "stream", label: "Live stream" },
  { key: "photos", label: "Photos" },
  { key: "posts", label: "Posting" },
] as const;

export const SERVICE_CHECKS = [
  { key: "power", label: "Batteries charged and power ready" },
  { key: "storage", label: "Memory cards and phones have space" },
  { key: "sound", label: "Microphones and sound tested" },
  { key: "projection", label: "Songs and verses ready to project" },
  { key: "internet", label: "Internet and data tested" },
  { key: "stream", label: "Test stream looks and sounds right" },
  { key: "recording", label: "Audio recording started" },
  { key: "backup", label: "Files copied to Drive afterwards" },
] as const;

export const FILE_KINDS = [
  { key: "photos", label: "Photos" },
  { key: "video", label: "Video" },
  { key: "audio", label: "Audio" },
  { key: "design", label: "Designs" },
  { key: "other", label: "Other" },
] as const;

/** Whole Drive folders, which the page shows apart from the single files. */
export const DRIVE_KIND = "drive";

/** The folder a Google Drive link points to, or null when it is not a folder link. */
export function driveFolderId(link: string) {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.protocol !== "https:" || url.hostname !== "drive.google.com") return null;
  return url.pathname.match(/\/folders\/([\w-]{10,})\/?$/)?.[1] ?? null;
}

export const PLATFORMS = ["WhatsApp", "Instagram", "Facebook", "Telegram", "TikTok", "YouTube"] as const;
export const TONES = ["Warm", "Exciting", "Short and simple", "Reverent"] as const;

export type Stage = (typeof STAGES)[number]["key"];
export type TaskKind = (typeof TASK_KINDS)[number]["key"];
export type FileKind = (typeof FILE_KINDS)[number]["key"];

export interface Teammate {
  id: string;
  name: string;
  avatar_url: string | null;
}

export interface MediaTask {
  id: string;
  title: string;
  kind: TaskKind;
  stage: Stage;
  due: string | null;
  assignee_id: string | null;
  link: string | null;
  notes: string | null;
}

/** A message to take clips from, with the thoughts in it and the second where each begins. */
export interface MessageMoments {
  id: string;
  title: string;
  speaker: string | null;
  audio_url: string;
  points: [at: number, text: string][];
}

export type MediaService = { id: string; title: string; date: string } & {
  [job in `crew_${(typeof CREW)[number]["key"]}`]: string | null;
} & { [check in `check_${(typeof SERVICE_CHECKS)[number]["key"]}`]: boolean };

export interface MediaFile {
  id: string;
  title: string;
  url: string;
  kind: FileKind | typeof DRIVE_KIND;
  added_by: string;
  created_at: string;
}

export const labelOf = (items: readonly { key: string; label: string }[], key: string) =>
  items.find((item) => item.key === key)?.label ?? key;
