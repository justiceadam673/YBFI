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
  /** When registration opens. Without it, registration is open from the start. */
  registration_opens_at?: string | null;
  registration_count: number;
  location: string | null;
  max_participants: number | null;
  is_active: boolean;
  created_at: string;
  custom_fields?: CustomField[];
}

export type ProgramStatus = "upcoming" | "open" | "full" | "closed" | "hidden";

/** Whether registration is scheduled and has not opened yet. */
export const opensLater = (moment?: string | null, at = Date.now()): moment is string => Boolean(moment) && Date.parse(moment!) > at;

export const programStatus = (program: Program): ProgramStatus => {
  if (!program.is_active) return "hidden";
  if (opensLater(program.registration_opens_at)) return "upcoming";
  if (isDeadlinePassed(program.registration_deadline)) return "closed";
  return program.max_participants && program.registration_count >= program.max_participants ? "full" : "open";
};

export const statusLabel: Record<ProgramStatus, string> = {
  upcoming: "Opening soon",
  open: "Open",
  full: "Full",
  closed: "Closed",
  hidden: "Hidden",
};
