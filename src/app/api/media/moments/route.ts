import { messageNotes } from "@/data/messageNotes";
import type { MessageMoments } from "@/lib/media";
import { requireMedia } from "@/server/auth";
import { col } from "@/server/db";
import { route } from "@/server/http";

/** The recordings a video can take clips from, with the moments the notes know. The full texts name members and stay with the admins. */
export const GET = route(async (): Promise<MessageMoments[]> => {
  await requireMedia();
  const [messages, saved] = await Promise.all([
    (await col("messages")).find({}).sort({ date: -1, created_at: -1 }).toArray(),
    (await col("message_notes")).find({}).toArray(),
  ]);
  const notes = new Map(saved.map((note) => [note._id, note]));
  return messages.map((message) => {
    const known = notes.get(message._id) ?? messageNotes[message._id];
    return { id: message._id, title: message.title, speaker: message.speaker ?? known?.speaker ?? null, audio_url: message.audio_url, points: known?.points ?? [] };
  });
});
