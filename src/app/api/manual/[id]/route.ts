import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { getChapter } from "@/server/manual";

export const GET = route<{ id: string }>(async (_request, { id }) => getChapter((await requireUser()).id, id));
