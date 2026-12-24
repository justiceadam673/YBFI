import "server-only";
import type { CurrentUser } from "@/server/auth";
import { col, newId, now, type Doc } from "@/server/db";
import { type Birthday, FAMILY_DAYS, OWN_DAYS, recentBirthday, recentMonths } from "@/lib/birthdays";
import { daysBetween, nigeriaDay } from "@/lib/dates";

/** One birthday in one year. It is made when the first person sees it or prays. */
interface CardDoc {
  _id: string;
  person_id: string;
  seen_by?: string[];
  prayed_by?: string[];
}

interface WishDoc {
  _id: string;
  card_id: string;
  person_id: string;
  /** Who wrote it. */
  user_id: string;
  text: string;
  created_at: string;
}

type Reader = Pick<CurrentUser, "id" | "role">;

const cardId = (personId: string, day: string) => `${personId}:${day.slice(0, 4)}`;
const nameOf = (person?: Doc) => person?.display_name || "Member";
const PUBLIC_FIELDS = { display_name: 1, avatar_url: 1 };

const birthdayOf = (person: Doc, readerId: string, today: string) =>
  recentBirthday(person.birth_day, person.birth_month, today, person._id === readerId ? OWN_DAYS : FAMILY_DAYS);

/** Today's birthdays and the ones just past, newest first. Days follow the clock in Nigeria. */
export async function listBirthdays(reader: Reader): Promise<Birthday[]> {
  const today = nigeriaDay();
  const users = await col("users");
  const people = await users
    .find({ birth_month: { $in: recentMonths(today, OWN_DAYS) } }, { projection: { ...PUBLIC_FIELDS, birth_day: 1, birth_month: 1 } })
    .toArray();
  const found = people.flatMap((person) => {
    const day = birthdayOf(person, reader.id, today);
    return day ? [{ person, day, id: cardId(person._id, day) }] : [];
  });
  if (!found.length) return [];

  const ids = found.map((item) => item.id);
  const [cards, wishes] = await Promise.all([
    (await col<CardDoc>("birthday_cards")).find({ _id: { $in: ids } }).toArray(),
    (await col<WishDoc>("birthday_wishes")).find({ card_id: { $in: ids } }).sort({ created_at: 1 }).toArray(),
  ]);
  // Names and photos come from the accounts, so they are always the current ones.
  const writers = new Map(
    (await users.find({ _id: { $in: [...new Set(wishes.map((wish) => wish.user_id))] } }, { projection: PUBLIC_FIELDS }).toArray()).map((writer) => [writer._id, writer]),
  );

  return found
    .map(({ person, day, id }): Birthday => {
      const card = cards.find((item) => item._id === id);
      const prayedBy = card?.prayed_by ?? [];
      const isMine = person._id === reader.id;
      return {
        id: person._id,
        name: nameOf(person),
        photo: person.avatar_url ?? null,
        day,
        days_ago: daysBetween(day, today),
        is_mine: isMine,
        seen: (card?.seen_by ?? []).includes(reader.id),
        prayed_by_me: prayedBy.includes(reader.id),
        prayer_count: prayedBy.length,
        wishes: wishes
          .filter((wish) => wish.card_id === id)
          .map((wish) => ({
            id: wish._id,
            name: nameOf(writers.get(wish.user_id)),
            photo: writers.get(wish.user_id)?.avatar_url ?? null,
            text: wish.text,
            created_at: wish.created_at,
            can_remove: isMine || reader.role === "admin" || wish.user_id === reader.id,
          })),
      };
    })
    // After the family's week, someone's own birthday stays only when there is something to read.
    .filter((item) => item.days_ago <= FAMILY_DAYS || item.wishes.length > 0 || item.prayer_count > 0)
    .sort((a, b) => Number(b.is_mine) - Number(a.is_mine) || a.days_ago - b.days_ago || a.name.localeCompare(b.name));
}

/** The card of a birthday this reader can see now, or null. */
async function openCard(personId: string, reader: Reader) {
  const person = await (await col("users")).findOne({ _id: personId }, { projection: { birth_day: 1, birth_month: 1 } });
  if (!person?.birth_day || !person.birth_month) return null;
  const day = birthdayOf(person, reader.id, nigeriaDay());
  return day && cardId(personId, day);
}

/** Counts each member once. Returns false when it is nobody's birthday. */
async function addToCard(personId: string, reader: Reader, list: "seen_by" | "prayed_by") {
  const id = await openCard(personId, reader);
  if (!id) return false;
  await (await col<CardDoc>("birthday_cards")).updateOne(
    { _id: id },
    { $addToSet: { [list]: reader.id }, $setOnInsert: { person_id: personId } },
    { upsert: true },
  );
  return true;
}

export const markSeen = (personId: string, reader: Reader) => addToCard(personId, reader, "seen_by");
export const prayOver = (personId: string, reader: Reader) => addToCard(personId, reader, "prayed_by");

export async function addWish(personId: string, reader: Reader, text: string) {
  const id = await openCard(personId, reader);
  if (!id) return false;
  await (await col<WishDoc>("birthday_wishes")).insertOne({ _id: newId(), card_id: id, person_id: personId, user_id: reader.id, text, created_at: now() });
  return true;
}

/** The writer, the person it was written to and admins may remove a wish. */
export async function removeWish(personId: string, id: string, reader: Reader): Promise<"removed" | "missing" | "refused"> {
  const wishes = await col<WishDoc>("birthday_wishes");
  const wish = await wishes.findOne({ _id: id, person_id: personId });
  if (!wish) return "missing";
  if (reader.role !== "admin" && ![wish.user_id, wish.person_id].includes(reader.id)) return "refused";
  await wishes.deleteOne({ _id: id });
  return "removed";
}

/** Removes what others wrote to someone, and their name from other cards. Their own wishes go with the rest of what they wrote. */
export async function removeBirthdays(personId: string) {
  await (await col("birthday_wishes")).deleteMany({ person_id: personId });
  const cards = await col("birthday_cards");
  await cards.deleteMany({ person_id: personId });
  await cards.updateMany(
    { $or: [{ seen_by: personId }, { prayed_by: personId }] },
    { $pull: { seen_by: personId, prayed_by: personId } } as object,
  );
}
