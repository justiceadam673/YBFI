import { isDeadlinePassed } from "@/lib/dates";

export interface CustomField {
  id: string;
  label: string;
  required: boolean;
}

export interface Program {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  registration_count: number;
  location: string | null;
  max_participants: number | null;
  is_active: boolean;
  created_at: string;
  custom_fields?: CustomField[];
}

export type ProgramStatus = "open" | "full" | "closed" | "hidden";

export const programStatus = (program: Program): ProgramStatus => {
  if (!program.is_active) return "hidden";
  if (isDeadlinePassed(program.registration_deadline)) return "closed";
  return program.max_participants && program.registration_count >= program.max_participants ? "full" : "open";
};

export const statusLabel: Record<ProgramStatus, string> = {
  open: "Open",
  full: "Full",
  closed: "Closed",
  hidden: "Hidden",
};
