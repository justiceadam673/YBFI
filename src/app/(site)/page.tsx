import { redirect } from "next/navigation";
import { getCurrentUser, nameOf } from "@/server/auth";
import { listBirthdays } from "@/server/birthdays";
import { getDailyProgress, listPrayers, listTestimonies } from "@/server/community";
import { getHomeUpdates } from "@/server/home";
import { listPlans } from "@/server/readingPlans";
import { latestRecordings } from "@/server/telegram";
import { dayKey, getDevotional } from "@/lib/dailyWalk";
import { publicPage, SITE_DESCRIPTION } from "@/lib/seo";
import MemberHome from "@/views/MemberHome";
import Welcome from "@/views/Welcome";

export const metadata = publicPage({ description: SITE_DESCRIPTION, path: "/" });

export const dynamic = "force-dynamic";

const VISITOR_WAIT_MS = 4000;

/** The front page must open even when the database is down or slow, so these parts can be left out. */
async function getVisitorExtras() {
  let timer: NodeJS.Timeout | undefined;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The database took too long")), VISITOR_WAIT_MS);
  });
  try {
    const [updates, testimonies] = await Promise.race([
      Promise.all([getHomeUpdates(), listTestimonies(null, 3)]),
      tooSlow,
    ]);
    return { program: updates.program, testimonies };
  } catch (error) {
    console.error("Front page opened without programme and testimonies", error);
    return { program: null, testimonies: [] };
  } finally {
    clearTimeout(timer);
  }
}

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    const { program, testimonies } = await getVisitorExtras();
    return <Welcome devotional={getDevotional(new Date())} program={program} testimonies={testimonies} />;
  }

  if (user.needs_details) redirect("/details");

  const [updates, progress, prayers, recordings, plans, birthdays] = await Promise.all([
    getHomeUpdates(),
    getDailyProgress(user.id),
    listPrayers(user),
    latestRecordings(1),
    user.in_corner ? listPlans(user.id) : [],
    listBirthdays(user),
  ]);
  const prayer = prayers.find((item) => item.status === "open" && !item.is_mine && !item.prayed_by_me) ?? null;

  return (
    <MemberHome
      userId={user.id}
      serverDay={dayKey(new Date())}
      firstName={nameOf(user).split(/\s+/)[0]}
      progress={progress}
      updates={updates}
      prayer={prayer}
      recording={recordings[0] ?? null}
      plans={plans}
      birthdays={birthdays}
    />
  );
}
