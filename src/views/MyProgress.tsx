"use client";

import { CornerFrame } from "@/components/corner/CornerFrame";
import { PersonReport } from "@/components/corner/PersonReport";
import { TransitionLink } from "@/components/site/PageTransition";
import { useToday } from "@/hooks/useToday";
import { useTracker } from "@/hooks/useTracker";
import { isCommitted, type Tracker } from "@/lib/habits";

const MyProgress = ({ serverDay, tracker: initialTracker }: { serverDay: string; tracker: Tracker }) => {
  const today = useToday(serverDay);
  const { tracker } = useTracker(initialTracker);
  return (
    <CornerFrame title="My progress" intro="See each day, week and month, what holds you back, and a pattern for your day that fits you.">
      {isCommitted(tracker, today) ? (
        <PersonReport tracker={tracker} today={today} />
      ) : (
        <p className="text-lg">
          Your report begins when you sign your commitment.{" "}
          <TransitionLink href="/billionaires-corner" label="Billionaire's Corner" className="font-semibold underline underline-offset-4">
            Read the rules and sign
          </TransitionLink>
        </p>
      )}
    </CornerFrame>
  );
};

export default MyProgress;
