"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { isLengthAllowed, LengthPicker, type Length } from "@/components/plans/LengthPicker";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useRefreshPlans } from "@/hooks/useReadingPlans";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { finishDay, startOfDay, type ReadingPlan } from "@/lib/readingPlans";

export const ChangePlan = ({ plan, today, onDone }: { plan: ReadingPlan; today: string; onDone: () => void }) => {
  const refresh = useRefreshPlans();
  const [length, setLength] = useState<Length>({ count: 1, unit: plan.kind === "bible" ? "years" : "months" });
  const [confirming, setConfirming] = useState<"restart" | "remove" | null>(null);
  const start = plan.start_day > today ? plan.start_day : today;
  const finished = plan.position >= plan.total;

  const change = useMutation({
    mutationFn: async (action: "length" | "restart" | "remove") => {
      if (action === "remove") return void (await unwrap(api.remove(`reading_plans/${plan.id}`)));
      const body = action === "length" ? { action, today, end_day: finishDay(start, length.count, length.unit) } : { action, today };
      await unwrap(api.patch(`reading_plans/${plan.id}`, body));
    },
    onSuccess: async (_, action) => {
      await refresh();
      toast.success({ length: "Your plan has a new length.", restart: "Your plan starts again today.", remove: "The plan is removed." }[action]);
      onDone();
    },
    onError: (error) => {
      setConfirming(null);
      toast.error(error.message);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isLengthAllowed(start, length)) change.mutate("length");
  };

  return (
    <div className="min-w-0 space-y-8">
      {!finished && (
        <form onSubmit={submit} className="space-y-6">
          <LengthPicker
            legend={start === today ? "Counting from today, finish in" : "How long should it take?"}
            start={start}
            left={plan.total - startOfDay(plan, today)}
            kind={plan.kind}
            value={length}
            onChange={setLength}
          />
          <Button type="submit" size="lg" className="w-full" disabled={change.isPending}>
            {change.isPending ? "Saving..." : "Save the new length"}
          </Button>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setConfirming("restart")}>
          <RotateCcw /> Start again
        </Button>
        <Button variant="secondary" onClick={() => setConfirming("remove")}>
          <Trash2 /> Remove this plan
        </Button>
      </div>
      <ConfirmDialog
        open={confirming !== null}
        title={confirming === "restart" ? "Start this plan again?" : "Remove this plan?"}
        description={
          confirming === "restart"
            ? "It goes back to the beginning and starts today, with the same number of days."
            : "Your place in it is lost. What you have read stays in Billionaire's Corner."
        }
        confirmLabel={confirming === "restart" ? "Start again" : "Remove"}
        destructive={confirming === "remove"}
        busy={change.isPending}
        onConfirm={() => confirming && change.mutate(confirming)}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
};
