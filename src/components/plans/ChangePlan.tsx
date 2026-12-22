"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { isLengthAllowed, LengthPicker, usualLength, type Length } from "@/components/plans/LengthPicker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRefreshPlans } from "@/hooks/useReadingPlans";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay } from "@/lib/dates";
import { finishDay, LEAST_WORDS, MISTAKE_HOURS, MOST_WORDS, startOfDay, type ReadingPlan } from "@/lib/readingPlans";

const Reason = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <label className="block font-bold">
    {label}
    <Textarea required minLength={LEAST_WORDS.reason} maxLength={MOST_WORDS} rows={3} className="mt-3 font-normal" value={value} onChange={(event) => onChange(event.target.value)} />
    <span className="mt-2 block text-sm font-normal text-muted-foreground">Only you and the super admin can read this.</span>
  </label>
);

/** A plan can finish sooner at any time, later once, and be stopped only with a reason. */
export const ChangePlan = ({ plan, today, onDone }: { plan: ReadingPlan; today: string; onDone: () => void }) => {
  const refresh = useRefreshPlans();
  const start = plan.start_day > today ? plan.start_day : today;
  const left = plan.total - startOfDay(plan, today);
  const [length, setLength] = useState<Length>(() => usualLength(start, plan.kind, left));
  const [reason, setReason] = useState("");
  const [stopping, setStopping] = useState(false);
  const allowed = isLengthAllowed(start, length, plan.kind, left);
  const end = allowed ? finishDay(start, length.count, length.unit) : null;
  const later = end !== null && end > plan.end_day;
  const isNew = Date.now() - Date.parse(plan.created_at) < MISTAKE_HOURS * 3_600_000;

  const change = useMutation({
    mutationFn: async (action: "length" | "stop" | "delete") => {
      if (action === "delete") return void (await unwrap(api.remove(`reading_plans/${plan.id}`)));
      await unwrap(api.patch(`reading_plans/${plan.id}`, action === "length" ? { action, today, end_day: end, reason } : { action, reason }));
    },
    onSuccess: async (_, action) => {
      await refresh();
      toast.success({ length: "Your plan has a new finish date.", stop: "The plan is stopped.", delete: "The plan is deleted." }[action]);
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (stopping) change.mutate("stop");
    else if (end) change.mutate("length");
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-6">
      {stopping ? (
        <>
          <p className="text-lg leading-relaxed">Someone who builds finishes. If you stop, this plan stays on your page as one you did not finish.</p>
          <Reason label="Why are you stopping?" value={reason} onChange={setReason} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" size="lg" onClick={() => setStopping(false)}>
              Keep going
            </Button>
            <Button type="submit" size="lg" variant="destructive" disabled={change.isPending}>
              {change.isPending ? "Stopping..." : "Stop this plan"}
            </Button>
          </div>
        </>
      ) : (
        <>
          <LengthPicker
            legend={start === today ? "Counting from today, finish in" : "How long should it take?"}
            start={start}
            left={left}
            kind={plan.kind}
            value={length}
            onChange={setLength}
          />
          {later && plan.extended && (
            <p className="font-semibold">You already gave this plan more time once. Choose a finish date on or before {formatDay(plan.end_day)}.</p>
          )}
          {later && !plan.extended && <Reason label={`This is later than ${formatDay(plan.end_day)}. You can do this once. Why do you need it?`} value={reason} onChange={setReason} />}
          <Button type="submit" size="lg" className="w-full" disabled={change.isPending || !end || (later && plan.extended)}>
            {change.isPending ? "Saving..." : "Save the new finish date"}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReason("");
                setStopping(true);
              }}
            >
              Stop this plan
            </Button>
            {isNew && (
              <Button type="button" variant="secondary" disabled={change.isPending} onClick={() => change.mutate("delete")}>
                Made by mistake: delete it
              </Button>
            )}
          </div>
        </>
      )}
    </form>
  );
};
