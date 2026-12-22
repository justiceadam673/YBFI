export interface HomeUpdates {
  announcements: { id: string; title: string; content: string }[];
  message: { id: string; title: string; speaker: string | null; date: string } | null;
  program: {
    id: string;
    title: string;
    location: string | null;
    start_date: string;
    registration_deadline: string;
    registration_opens_at: string | null;
  } | null;
}
