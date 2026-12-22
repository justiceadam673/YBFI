import { z } from "zod";
import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { addEntry, getWealth } from "@/server/wealth";
import { isDay } from "@/lib/dates";
import { CURRENCIES, MONEY_KINDS, type MoneyEntry } from "@/lib/wealth";

const input = z
  .object({
    kind: z.enum(["worth", ...MONEY_KINDS.map((kind) => kind.key)] as [MoneyEntry["kind"], ...MoneyEntry["kind"][]]),
    day: z.string().refine((day) => isDay(day) && Date.parse(day) < Date.now() + 14 * 3_600_000, "Please choose today or an earlier day"),
    amount: z.number("Please enter an amount").min(-1e15).max(1e15),
    currency: z.enum(CURRENCIES),
    rate: z.number().positive("Please enter how many naira make one dollar.").max(1e7).nullable().default(null),
    note: fields.optional(200),
  })
  // Someone who owes more than they own has a worth below zero.
  .refine((entry) => entry.kind === "worth" || entry.amount > 0, "Please enter an amount above zero");

export const GET = route(async () => getWealth((await requireUser()).id));

export const POST = route(async (request) => {
  const user = await requireUser();
  await addEntry(user.id, await readBody(request, input));
});
