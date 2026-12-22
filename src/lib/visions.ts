export interface Vision {
  id: string;
  title: string;
  description: string;
  dreamer_name: string;
  category: "dream" | "vision";
  status: string;
  date_received: string;
  scripture_reference: string | null;
  reflection_notes: string | null;
  background_image_url: string | null;
  audio_url: string | null;
  can_edit?: boolean;
}

export const STATUSES = [
  { value: "waiting", label: "Waiting" },
  { value: "in_progress", label: "In progress" },
  { value: "fulfilled", label: "Fulfilled" },
];

export const statusLabel = (status: string) => STATUSES.find((item) => item.value === status)?.label ?? status;
export const categoryLabel = (vision: Pick<Vision, "category">) => (vision.category === "vision" ? "Vision" : "Dream");
