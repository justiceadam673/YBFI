import type { Teammate } from "@/lib/media";
import { requireMedia } from "@/server/auth";
import { col } from "@/server/db";
import { route } from "@/server/http";

/** The people a job can be given to: the media team and the admins. Only names and photos. */
export const GET = route(async (): Promise<Teammate[]> => {
  await requireMedia();
  const people = await (await col("users"))
    .find({ $or: [{ media_team: true }, { role: "admin" }] }, { projection: { display_name: 1, avatar_url: 1 } })
    .toArray();
  return people
    .map((person) => ({ id: person._id as string, name: person.display_name || "No name yet", avatar_url: person.avatar_url ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name));
});
