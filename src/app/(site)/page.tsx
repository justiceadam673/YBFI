import { getCurrentUser, nameOf } from "@/server/auth";
import { getDailyProgress, listPrayers, listTestimonies } from "@/server/community";
import { getHomeUpdates } from "@/server/home";
import { dayKey, getDevotional } from "@/lib/dailyWalk";
import MemberHome from "@/views/MemberHome";
import Welcome from "@/views/Welcome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    const [updates, testimonies] = await Promise.all([getHomeUpdates(), listTestimonies(null, 3)]);
    return <Welcome devotional={getDevotional(new Date())} program={updates.program} testimonies={testimonies} />;
  }

  const [updates, progress, prayers] = await Promise.all([
    getHomeUpdates(),
    getDailyProgress(user.id),
    listPrayers(user.id),
  ]);
  const prayer = prayers.find((item) => item.status === "open" && !item.is_mine && !item.prayed_by_me) ?? null;

  return (
    <MemberHome
      serverDay={dayKey(new Date())}
      firstName={nameOf(user).split(/\s+/)[0]}
      progress={progress}
      updates={updates}
      prayer={prayer}
    />
  );
}
