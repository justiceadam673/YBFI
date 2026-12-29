"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { useRefreshTracker } from "@/hooks/useTracker";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { inStreak, isHabitDone, type Tracker } from "@/lib/habits";

/** Asked after a missed day. Today's habits open as soon as it is answered. */
export const MissedDay = ({ tracker, day }: { tracker: Tracker; day: string }) => {
  const refresh = useRefreshTracker();
  const [review, setReview] = useState("");
  const missed = tracker.habits.filter((habit) => inStreak(habit) && !isHabitDone(tracker, habit, day));
  const send = useMutation({
    mutationFn: () => unwrap(api.post("tracker/review", { day, review })),
    onSuccess: async () => {
      await refresh();
      toast.success("Your day is open. Start again from today.");
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate();
  };
  return (
    <form onSubmit={submit} className="rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">You missed yesterday.</h2>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed">
        Not finished: {missed.map((habit) => habit.name.toLowerCase()).join(", ")}. Your streak is back to zero. Write why, and today opens at once.
      </p>
      <label className="mt-8 block max-w-2xl">
        <span className="font-bold text-flame">What got in the way, and what will you do differently today?</span>
        <Textarea required minLength={20} maxLength={1000} rows={3} className="mt-3 border-white/40 bg-transparent text-white" value={review} onChange={(event) => setReview(event.target.value)} />
      </label>
      <button
        type="submit"
        disabled={send.isPending}
        className="mt-6 min-h-14 rounded-full bg-flame px-8 text-lg font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {send.isPending ? "Sending..." : "Send my reason"}
      </button>
    </form>
  );
};
