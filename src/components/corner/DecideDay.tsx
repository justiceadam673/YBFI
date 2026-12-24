"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flame as FlameIcon, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerPerson, MemberRecord } from "@/lib/corner";
import type { Decision, Verdict } from "@/lib/habits";

interface DecideDayProps {
  member: Pick<CornerPerson, "id" | "name">;
  day: string;
  today: string;
  /** What was decided before. That choice is not offered again. */
  verdict?: Verdict | null;
  /** The streak they get back if it is restored. */
  streak: number;
}

const DONE: Record<Decision, (name: string) => string> = {
  cleared: (name) => `Everything is as it was for ${name}.`,
  restored: (name) => `The streak of ${name} is restored.`,
  reset: (name) => `The streak of ${name} is back to zero.`,
};

/** The super admin's answers to a reason for a missed day. Each one opens the member's day. */
export const DecideDay = ({ member, day, today, verdict, streak }: DecideDayProps) => {
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: (decision: Decision) => unwrap(api.patch<MemberRecord>(`corner/members/${member.id}`, { action: "decide", day, today, verdict: decision })),
    onSuccess: async (record, decision) => {
      queryClient.setQueryData(["corner-member", member.id], record);
      // The super admin may be in the Corner too.
      await Promise.all(["corner-members", "tracker"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(DONE[decision](member.name));
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <div className="flex flex-wrap items-start gap-2">
      {verdict !== "cleared" && (
        <Button className="bg-flame text-flame-foreground hover:bg-flame/85" disabled={decide.isPending} aria-label={`Restore everything for ${member.name}`} onClick={() => decide.mutate("cleared")}>
          <Undo2 /> Restore everything
        </Button>
      )}
      {/* Without a streak to give back this would do nothing. */}
      {verdict !== "restored" && streak > 0 && (
        <Button variant="secondary" disabled={decide.isPending} aria-label={`Restore the streak of ${member.name}`} onClick={() => decide.mutate("restored")}>
          <FlameIcon /> Restore only the streak: {streak} {streak === 1 ? "day" : "days"}
        </Button>
      )}
      {verdict !== "reset" && (
        <Button variant="secondary" disabled={decide.isPending} aria-label={`Reset the streak of ${member.name} to zero`} onClick={() => decide.mutate("reset")}>
          <RotateCcw /> Reset to zero
        </Button>
      )}
    </div>
  );
};
