import "server-only";
import { col } from "@/server/db";
import type { HomeUpdates } from "@/lib/home";

type AnnouncementDoc = { _id: string; title: string; content: string; created_at: string };
type MessageDoc = {
  _id: string;
  title: string;
  speaker: string | null;
  date: string;
  created_at: string;
};
type ProgramDoc = {
  _id: string;
  title: string;
  location: string | null;
  start_date: string;
  registration_deadline: string;
  registration_opens_at?: string | null;
  is_active: boolean;
};

export const getHomeUpdates = async (): Promise<HomeUpdates> => {
  const [announcements, messages, programs] = await Promise.all([
    col<AnnouncementDoc>("announcements"),
    col<MessageDoc>("messages"),
    col<ProgramDoc>("programs"),
  ]);
  const [announcementDocs, messageDoc, programDocs] = await Promise.all([
    announcements.find({}).sort({ created_at: -1 }).limit(3).toArray(),
    messages.find({}).sort({ created_at: -1 }).limit(1).next(),
    programs.find({ is_active: true }).toArray(),
  ]);

  const now = Date.now();
  const next = programDocs
    .filter((program) => new Date(program.start_date).getTime() > now)
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())[0];

  return {
    announcements: announcementDocs.map(({ _id, title, content }) => ({ id: _id, title, content })),
    message: messageDoc && {
      id: messageDoc._id,
      title: messageDoc.title,
      speaker: messageDoc.speaker ?? null,
      date: messageDoc.date,
    },
    program: next
      ? {
          id: next._id,
          title: next.title,
          location: next.location ?? null,
          start_date: next.start_date,
          registration_deadline: next.registration_deadline,
          registration_opens_at: next.registration_opens_at ?? null,
        }
      : null,
  };
};
