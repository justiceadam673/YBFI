import { z } from "zod";
import { toAddress } from "@/lib/contacts";
import { requireAdmin } from "@/server/auth";
import { col, toPublic } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { optOut, optOutId } from "@/server/mailings";

const input = z.object({ channel: z.enum(["email", "whatsapp"]), to: z.string().trim().max(200) });

export const GET = route(async () => {
  await requireAdmin();
  return (await (await col("opt_outs")).find().sort({ created_at: -1 }).toArray()).map((doc) => toPublic(doc));
});

export const POST = route(async (request) => {
  await requireAdmin();
  const { channel, to } = await readBody(request, input);
  const address = toAddress(channel, to);
  if (!address) throw new HttpError(400, channel === "email" ? "Please enter a full email address." : "Please enter a full phone number.");
  await optOut(channel, address);
});

export const DELETE = route(async (request) => {
  await requireAdmin();
  const params = request.nextUrl.searchParams;
  const { channel, to } = input.parse({ channel: params.get("channel"), to: params.get("to") });
  await (await col("opt_outs")).deleteOne({ _id: optOutId(channel, to) });
});
