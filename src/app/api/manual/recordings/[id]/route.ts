import { requireAdmin } from "@/server/auth";
import { route } from "@/server/http";
import { askForText, recordingText } from "@/server/manual";

/** What the site heard in a recording, not yet corrected by anyone. */
export const GET = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  return { text: await recordingText(id) };
});

/** Asks for the text of this recording before the others. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  await askForText(id);
});
