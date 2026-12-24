import "server-only";
import { inCorner, nameOf, superAdminFilter, type CurrentUser } from "@/server/auth";
import { col, newId, now, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import type { CornerMessages } from "@/lib/cornerMessages";

/** `to` and `read` hold account ids. A message to everyone keeps who was in the Corner that day. */
type MessageDoc = Doc & { from_id: string; from_name: string; body: string; everyone: boolean; to: string[]; read: string[]; created_at: string };

const SHOWN = 100;

const messages = () => col<MessageDoc>("corner_messages");

export const listMessages = async (user: CurrentUser): Promise<CornerMessages> => {
  const all = await messages();
  const latest = (filter: object) => all.find(filter).sort({ created_at: -1 }).limit(SHOWN).toArray();
  const [received, sent] = await Promise.all([
    latest({ to: user.id }),
    user.corner_role ? latest(user.corner_role === "super" ? {} : { from_id: user.id }) : null,
  ]);
  const single = (sent ?? []).filter((message) => !message.everyone).flatMap((message) => message.to);
  const people = single.length ? await (await col("users")).find({ _id: { $in: single } }, { projection: { display_name: 1 } }).toArray() : [];
  const names = new Map(people.map((person) => [person._id, person.display_name || "No name yet"]));
  const common = ({ _id, from_name, body, created_at, everyone }: MessageDoc) => ({ id: _id, from: from_name, body, sent_at: created_at, everyone });
  return {
    received: received.map((message) => ({ ...common(message), read: message.read.includes(user.id) })),
    sent: sent && sent.map((message) => ({
      ...common(message),
      to: message.everyone ? null : names.get(message.to[0]) ?? "Someone who left",
      people: message.to.length,
      read_by: message.read.length,
    })),
  };
};

/** Sends to one person, or to everyone in the Corner when `to` is null. Answers with the accounts that got it. */
export const sendMessage = async (sender: CurrentUser, to: string | null, body: string): Promise<Doc[]> => {
  const inside = await (await col("users")).find({
    ...(to && { _id: to }),
    $or: [{ corner_access: "approved" }, { corner_admin: true }, ...superAdminFilter()],
  }).toArray();
  const people = inside.filter((account) => inCorner(account) && account._id !== sender.id);
  if (people.length === 0) {
    if (to === sender.id) throw new HttpError(400, "You can't send a message to yourself.");
    throw to ? new HttpError(404, "This billionaire is not in Billionaire's Corner.") : new HttpError(400, "Nobody else is in the Corner yet.");
  }
  await (await messages()).insertOne({
    _id: newId(), from_id: sender.id, from_name: nameOf(sender), body, everyone: to === null, to: people.map((account) => account._id), read: [], created_at: now(),
  });
  return people;
};

export const markRead = async (user: CurrentUser, id: string) => {
  const result = await (await messages()).updateOne({ _id: id, to: user.id }, { $addToSet: { read: user.id } });
  if (!result.matchedCount) throw new HttpError(404, "This message is no longer here.");
};

/** Takes a message back from everyone who got it. Only its sender and the super admin can. */
export const deleteMessage = async (user: CurrentUser, id: string) => {
  const result = await (await messages()).deleteOne({ _id: id, ...(user.corner_role !== "super" && { from_id: user.id }) });
  if (!result.deletedCount) throw new HttpError(404, "This message is no longer here.");
};

/** Part of deleting an account: what they wrote goes, and so does every trace of what they got. */
export const removeMessagesOf = async (userId: string) => {
  const all = await messages();
  await all.deleteMany({ $or: [{ from_id: userId }, { everyone: false, to: userId }] });
  await all.updateMany({ to: userId }, { $pull: { to: userId, read: userId } } as object);
};
