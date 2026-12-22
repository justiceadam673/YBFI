import { after } from "next/server";
import { z } from "zod";
import { requireCornerAdmin } from "@/server/auth";
import { decideAccess } from "@/server/corner";
import { cornerEmail, emailConfigured, sendEmail } from "@/server/email";
import { readBody, route } from "@/server/http";

/** The leaders of Billionaire's Corner let someone in, say no, or take them out. */
export const PUT = route<{ id: string }>(async (request, { id }) => {
  await requireCornerAdmin();
  const { approved } = await readBody(request, z.object({ approved: z.boolean() }));
  const account = await decideAccess(id, approved);
  if (approved && account?.email && emailConfigured()) {
    after(() => sendEmail(account.email, cornerEmail(account.display_name || "friend")).catch((error) => console.error("Telling a member they are approved failed", error)));
  }
});
