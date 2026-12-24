"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flame as FlameIcon, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerPerson, MemberRecord } from "@/lib/corner";
import type { Verdict } from "@/lib/habits";

interface DecideDayProps {
  member: Pick<CornerPerson, "id" | "name">;
  day: string;
  today: string;
  /** What was decided before. That choice is not offered again. */
  verdict?: Verdict | null;
  /** The streak they get back if it is restored. */
  streak: number;
}

/** The super admin's two answers to a reason for a missed day. Either one opens the member's day. */
export const DecideDay = ({ member, day, today, verdict, streak }: DecideDayProps) => {
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: (restore: boolean) => unwrap(api.patch<MemberRecord>(`corner/members/${member.id}`, { action: "decide", day, today, restore })),
    onSuccess: async (record, restore) => {
      queryClient.setQueryData(["corner-member", member.id], record);
      // The super admin may be in the Corner too.
      await Promise.all(["corner-members", "tracker"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(restore ? `The streak of ${member.name} is restored.` : `The streak of ${member.name} is back to zero.`);
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <div className="flex flex-wrap items-start gap-2">
      {verdict !== "restored" && (
        <Button className="bg-flame text-flame-foreground hover:bg-flame/85" disabled={decide.isPending} aria-label={`Restore the streak of ${member.name}`} onClick={() => decide.mutate(true)}>
          <FlameIcon /> Restore to {streak} {streak === 1 ? "day" : "days"}
        </Button>
      )}
      {verdict !== "reset" && (
        <Button variant="secondary" disabled={decide.isPending} aria-label={`Reset the streak of ${member.name} to zero`} onClick={() => decide.mutate(false)}>
          <RotateCcw /> Reset to zero
        </Button>
      )}
    </div>
  );
};
