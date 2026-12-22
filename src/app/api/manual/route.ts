import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { listChapters } from "@/server/manual";

export const GET = route(async () => listChapters((await requireUser()).id));
