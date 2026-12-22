import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { moneyInput } from "@/server/cornerInput";
import { addEntry, getWealth } from "@/server/wealth";

export const GET = route(async () => getWealth((await requireUser()).id));

export const POST = route(async (request) => {
  const user = await requireUser();
  await addEntry(user.id, await readBody(request, moneyInput));
});
