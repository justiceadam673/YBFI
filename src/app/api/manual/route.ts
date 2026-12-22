import { requireCornerMember } from "@/server/auth";
import { route } from "@/server/http";
import { listChapters } from "@/server/manual";

export const GET = route(async () => listChapters((await requireCornerMember()).id));
