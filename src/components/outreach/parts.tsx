import type { ReactNode } from "react";
import type { Mailing } from "@/lib/outreach";

export const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-3xl bg-card p-6 sm:p-8">
    <h2 className="mb-6 text-3xl font-extrabold leading-tight">{title}</h2>
    {children}
  </section>
);

export const count = (mailing: Mailing, ...statuses: (keyof Mailing["counts"])[]) =>
  statuses.reduce((sum, status) => sum + (mailing.counts[status] ?? 0), 0);

export const total = (mailing: Mailing) => Object.values(mailing.counts).reduce((sum, number) => sum + number, 0);

export const Progress = ({ mailing }: { mailing: Mailing }) => {
  // People who opted out or were stopped were never going to get it.
  const all = count(mailing, "waiting", "sending", "sent", "failed");
  const sent = count(mailing, "sent");
  return (
    <div role="progressbar" aria-label="Sent" aria-valuemin={0} aria-valuemax={all} aria-valuenow={sent} className="h-3 overflow-hidden rounded-full bg-secondary">
      <div className="h-full origin-left rounded-full bg-flame transition-transform duration-700" style={{ transform: `scaleX(${all ? sent / all : 0})` }} />
    </div>
  );
};

export const NameHint = () => (
  <p className="text-sm text-muted-foreground">
    Write <strong className="text-foreground">{"{name}"}</strong> where each person's name should go. Someone without a name is called "friend".
  </p>
);
