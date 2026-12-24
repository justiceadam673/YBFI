import { requireCornerAdmin, requireCornerMember } from "@/server/auth";
import { deleteMessage, markRead } from "@/server/cornerMessages";
import { route } from "@/server/http";

/** Marks a message as read by the person who got it. */
export const PUT = route<{ id: string }>(async (_request, { id }) => {
  await markRead(await requireCornerMember(), id);
});

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await deleteMessage(await requireCornerAdmin(), id);
});
