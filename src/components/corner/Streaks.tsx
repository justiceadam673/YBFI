"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flame as FlameIcon, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerMember, CornerPerson, CornerRole, StreakChange } from "@/lib/corner";
import { formatDay } from "@/lib/dates";

type Person = Pick<CornerPerson, "id" | "name">;

const inDays = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Changes one streak, or everyone's when there is no person. */
const useChangeStreak = (today: string, person?: Person) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: StreakChange) => {
      if (person) await unwrap(api.patch(`corner/members/${person.id}`, { action: "streak", today, change }));
      return person ? 1 : (await unwrap(api.post<{ people: number }>("corner/streaks", { today, change }))).people;
    },
    onSuccess: async (people, change) => {
      // The leader may be in the Corner too.
      await Promise.all(["corner-members", "corner-member", "tracker"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      const done = change === "restore" ? "restored" : "reset to zero";
      toast.success(person ? `The streak of ${person.name} is ${done}.` : people === 0 ? "There was no streak to change." : `${people} ${people === 1 ? "streak is" : "streaks are"} ${done}.`);
    },
    onError: (error) => toast.error(error.message),
  });
};

/** Gives one billionaire's last streak back, or takes the present one to zero. */
export const StreakButtons = ({ person, today, streak, lost }: { person: Person; today: string; streak: number; lost: number }) => {
  const change = useChangeStreak(today, person);
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex flex-wrap gap-3">
      {lost > 0 && (
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" disabled={change.isPending} aria-label={`Restore the streak of ${person.name} to ${inDays(lost)}`} onClick={() => change.mutate("restore")}>
          <FlameIcon /> Restore to {inDays(lost)}
        </Button>
      )}
      {streak > 0 && (
        <Button size="lg" variant="secondary" disabled={change.isPending} aria-label={`Reset the streak of ${person.name} to zero`} onClick={() => setAsking(true)}>
          <RotateCcw /> Reset to zero
        </Button>
      )}
      <ConfirmDialog
        open={asking}
        title={`Reset the streak of ${person.name}?`}
        description={`Their ${inDays(streak)} in a row go back to zero. What they recorded stays, and you can restore the streak afterwards.`}
        confirmLabel="Reset to zero"
        busy={change.isPending}
        onConfirm={() => change.mutate("reset", { onSettled: () => setAsking(false) })}
        onClose={() => setAsking(false)}
      />
    </div>
  );
};

const FOR_ALL = {
  restore: { title: "Restore every streak?", description: "Everyone in this list gets the streak back that they last lost.", confirmLabel: "Restore all" },
  reset: { title: "Reset every streak to zero?", description: "Everyone starts again from zero. What they recorded stays, and you can restore the streaks afterwards.", confirmLabel: "Reset all" },
} as const;

/** Where the Corner's leaders restore streaks that were reset, one by one or all together. */
export const Streaks = ({ members, role, today }: { members: CornerMember[]; role: CornerRole; today: string }) => {
  const change = useChangeStreak(today);
  const [asking, setAsking] = useState<StreakChange | null>(null);
  const lost = members.flatMap((member) => (member.lost ? [{ ...member, lost: member.lost }] : [])).sort((a, b) => b.lost.streak - a.lost.streak);
  return (
    <section aria-labelledby="corner-streaks" className="mb-14 rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <h2 id="corner-streaks" className="text-3xl font-extrabold sm:text-4xl">
        Restore or reset streaks
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        A missed day takes a streak to zero. Here you can give it back. To reset one billionaire, open them below.
        {role === "admin" && " Your own streak and the super admin's stay as they are."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" disabled={lost.length === 0 || change.isPending} onClick={() => setAsking("restore")}>
          <FlameIcon /> Restore all
        </Button>
        <Button size="lg" variant="secondary" disabled={change.isPending || !members.some((member) => member.full_days > 0)} onClick={() => setAsking("reset")}>
          <RotateCcw /> Reset all to zero
        </Button>
      </div>
      {lost.length === 0 ? (
        <p className="mt-6 border-t border-white/25 pt-6 text-lg font-bold">Nobody has a streak to give back right now.</p>
      ) : (
        <ul className="mt-6 max-h-[44rem] divide-y divide-white/25 overflow-y-auto border-y border-white/25">
          {lost.map(({ id, name, photo, lost: { day, reason, streak } }) => (
            <li key={id} className="grid gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="flex min-w-0 items-start gap-4">
                <PersonPhoto name={name} photo={photo} className="bg-sky text-sky-foreground" />
                <div className="min-w-0">
                  <p className="text-xl font-bold [overflow-wrap:anywhere]">{name}</p>
                  <p>{day ? `Missed ${formatDay(day)}` : "Reset by a leader"}</p>
                  {reason && <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">“{reason}”</p>}
                </div>
              </div>
              <StreakButtons person={{ id, name }} today={today} streak={0} lost={streak} />
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={asking !== null}
        {...FOR_ALL[asking ?? "restore"]}
        busy={change.isPending}
        onConfirm={() => asking && change.mutate(asking, { onSettled: () => setAsking(null) })}
        onClose={() => setAsking(null)}
      />
    </section>
  );
};
