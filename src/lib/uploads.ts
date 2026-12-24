/** Upload rules shared by the browser and the server. */
const MB = 1024 * 1024;

const IMAGES = ["image/jpeg", "image/png", "image/webp"];
const AUDIO = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/webm"];

export const UPLOAD_KINDS = {
  // The browser shrinks these first (toProfilePhoto), because the database is small.
  avatar: { types: IMAGES, maxBytes: MB, adminOnly: false },
  "tag-photo": { types: IMAGES, maxBytes: 10 * MB, adminOnly: false },
  "vision-image": { types: IMAGES, maxBytes: 10 * MB, adminOnly: false },
  "vision-audio": { types: AUDIO, maxBytes: 25 * MB, adminOnly: false },
  gallery: { types: IMAGES, maxBytes: 15 * MB, adminOnly: true },
  blog: { types: IMAGES, maxBytes: 15 * MB, adminOnly: true },
  program: { types: IMAGES, maxBytes: 15 * MB, adminOnly: true },
  "book-cover": { types: IMAGES, maxBytes: 10 * MB, adminOnly: true },
  "book-file": { types: ["application/pdf"], maxBytes: 60 * MB, adminOnly: true },
  message: { types: AUDIO, maxBytes: 150 * MB, adminOnly: true },
} as const;

export type UploadKind = keyof typeof UPLOAD_KINDS;

/** Files travel and are stored in pieces, because Vercel caps one request at 4.5 MB. */
export const CHUNK_BYTES = 2 * MB;
