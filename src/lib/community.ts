import type { Result } from "@/lib/api";

// Shapes the browser receives. Anonymous requests never carry a name or a user id.
export interface Encouragement {
  id: string;
  name: string;
  text: string;
  created_at: string;
  can_remove: boolean;
}

export interface PrayerRequest {
  id: string;
  name: string | null;
  prayer: string;
  prayer_count: number;
  prayed_by_me: boolean;
  is_mine: boolean;
  can_remove: boolean;
  status: "open" | "answered";
  answer_note: string | null;
  answered_at: string | null;
  created_at: string;
  encouragements: Encouragement[];
}

export interface Testimony {
  id: string;
  name: string;
  testimony: string;
  amen_count: number;
  amen_by_me: boolean;
  can_remove: boolean;
  created_at: string;
}

export const LIMITS = { prayer: 5000, encouragement: 300, answer: 1000, testimony: 5000 } as const;

/** Returns the data from an API call, or throws its error, which is what React Query expects. */
export const unwrap = async <T>(call: Promise<Result<T>>): Promise<T> => {
  const { data, error } = await call;
  if (error) throw error;
  return data;
};
