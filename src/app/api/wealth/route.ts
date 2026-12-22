import { requireCornerMember } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { moneyInput } from "@/server/cornerInput";
import { addEntry, getWealth } from "@/server/wealth";

export const GET = route(async () => getWealth((await requireCornerMember()).id));

export const POST = route(async (request) => {
  const user = await requireCornerMember();
  await addEntry(user.id, await readBody(request, moneyInput));
});
