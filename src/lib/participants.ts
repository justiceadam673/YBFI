import type { ParticipantTagData } from "@/components/ParticipantTag";

export interface Participant {
  id: string;
  participant_code: string | null;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination: string | null;
  special_request: string | null;
  photo_url: string | null;
  role: string | null;
  tag_status: string | null;
  tag_design?: number | null;
  is_coordinator?: boolean;
  tag_sent_at: string | null;
  tag_notified_at?: string | null;
  created_at: string;
  program_id: string;
  programs?: {
    title: string;
    image_url: string | null;
    start_date: string;
    end_date: string;
    location: string | null;
  } | null;
}

export const DEFAULT_ROLE = "Participant";

export const isApproved = (person: Participant) => person.tag_status === "approved";

/** Walk-ins without an email get a made-up address that nothing can be sent to. */
export const realEmail = (person: Participant) => {
  const email = person.email?.trim() ?? "";
  return email.endsWith("@walkin.ybfi") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : email;
};

export const toTagData = (person: Participant): ParticipantTagData => ({
  registrationId: person.id,
  name: person.name,
  email: person.email,
  phone: person.phone,
  gender: person.gender,
  denomination: person.denomination,
  programTitle: person.programs?.title || "YBFI Program",
  programImageUrl: person.programs?.image_url,
  startDate: person.programs?.start_date,
  endDate: person.programs?.end_date,
  location: person.programs?.location,
  participantCode: person.participant_code || "—",
  photoUrl: person.photo_url,
  role: person.role,
  tagStatus: person.tag_status,
  tagDesign: person.tag_design,
  isCoordinator: Boolean(person.is_coordinator),
});
