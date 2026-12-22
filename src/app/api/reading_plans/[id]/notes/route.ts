import { requireCornerMember } from "@/server/auth";
import { route } from "@/server/http";
import { listNotes } from "@/server/readingPlans";

export const GET = route<{ id: string }>(async (_request, { id }) => listNotes((await requireCornerMember()).id, id));
