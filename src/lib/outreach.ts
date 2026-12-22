import type { Channel } from "@/lib/contacts";

export const MAX_PEOPLE = 5000;
export const MAX_SUBJECT = 150;
export const MAX_BODY: Record<Channel, number> = { email: 20_000, whatsapp: 2000 };

export type PersonStatus = "waiting" | "sending" | "sent" | "failed" | "opted_out" | "stopped";

export interface Mailing {
  id: string;
  channel: Channel;
  subject: string | null;
  body: string;
  audience: string;
  created_by: string;
  created_at: string;
  counts: Partial<Record<PersonStatus, number>>;
}

export interface MailingPerson {
  id: string;
  name: string | null;
  to: string;
  status: PersonStatus;
  error: string | null;
}

/** How many more emails Gmail should be given today. */
export interface Allowance {
  configured: boolean;
  limit: number;
  left: number;
  /** Set when Gmail itself has asked us to wait. */
  paused_until: string | null;
}

export interface OptOut {
  id: string;
  channel: Channel;
  to: string;
  created_at: string;
}

/** Puts a person's name into the message. Without a name, "Hello {name}," reads "Hello friend,". */
export const personalise = (text: string, name?: string | null) => text.replace(/\{name\}/gi, () => name?.trim() || "friend");

const STOP_LINE = "Reply STOP if you don't want these messages.";

export const whatsappText = (body: string, name?: string | null) => `${personalise(body.trim(), name)}\n\n${STOP_LINE}`;

/** Opens the chat with the message already written. The person still presses send. */
export const whatsappLink = (to: string, text: string) => `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
