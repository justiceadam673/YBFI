import { requireUser } from "@/server/auth";
import { listBirthdays } from "@/server/birthdays";
import { route } from "@/server/http";

export const GET = route(async () => listBirthdays(await requireUser()));
