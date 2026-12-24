export const MESSAGE_LIMIT = 3000;

/** A message as the person it was sent to sees it. */
export interface ReceivedMessage {
  id: string;
  from: string;
  body: string;
  sent_at: string;
  /** Sent to the whole Corner at once. */
  everyone: boolean;
  read: boolean;
}

/** The same message as the leaders see it. */
export interface SentMessage extends Pick<ReceivedMessage, "id" | "from" | "body" | "sent_at" | "everyone"> {
  /** The name of the person who got it, or null when it went to everyone. */
  to: string | null;
  people: number;
  read_by: number;
}

export interface CornerMessages {
  received: ReceivedMessage[];
  /** What this leader sent, or what every leader sent for the super admin. Null for everyone else. */
  sent: SentMessage[] | null;
}
