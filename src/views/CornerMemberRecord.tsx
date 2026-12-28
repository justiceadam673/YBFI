"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, BookPlus, NotebookPen, Pencil, Plus, SlidersHorizontal, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { PersonReport } from "@/components/corner/PersonReport";
import { DecideDay } from "@/components/corner/DecideDay";
import { StreakButtons } from "@/components/corner/Streaks";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { CorrectCommitment } from "@/components/corner/CorrectCommitment";
import { CorrectDay } from "@/components/corner/CorrectDay";
import { CorrectPlan } from "@/components/corner/CorrectPlan";
import { kindName, MoneyForm } from "@/components/corner/MoneyForm";
import { WriteMessage } from "@/components/corner/WriteMessage";
import { EditHabits } from "@/components/habits/EditHabits";
import { PastSeasons } from "@/components/habits/PastSeasons";
import { MonthTotals, Weeks } from "@/components/habits/Progress";
import { NewPlan } from "@/components/plans/NewPlan";
import { PlanNotes } from "@/components/plans/PlanNotes";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { TransitionLink } from "@/components/site/PageTransition";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useCornerAccess } from "@/hooks/useCornerAccess";
import { useToday } from "@/hooks/useToday";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerRole, MemberRecord } from "@/lib/corner";
import { formatDay } from "@/lib/dates";
import { dayCount, describeCount, fullDays, isCommitted, isHabitDone, rankAt, restoredDays, streakBefore, type Tracker, type Decision } from "@/lib/habits";
import { describeReading, hasOwnPlan, isActive, planDays, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";
import { dollars, latestWorth, type MoneyEntry } from "@/lib/wealth";
import { cn } from "@/lib/utils";

const SHOWN = 20;

type OpenDialog =
  | { kind: "habits" | "commitment" | "add-money" }
  | { kind: "new-plan"; plan: PlanKind }
  | { kind: "plan" | "notes"; id: string }
  | { kind: "money"; id: string };

const TITLES: Record<OpenDialog["kind"], string> = {
  habits: "Change the goals",
  commitment: "Change the commitment",
  "add-money": "Add to the money record",
  "new-plan": "New plan",
  plan: "Change this plan",
  notes: "Notes",
  money: "Correct this entry",
};

const VERDICTS: Record<Decision, string> = { cleared: "Everything restored", restored: "Streak restored", reset: "Reset to zero" };

/** Something that can't be undone, held until it is confirmed. */
interface Question {
  title: string;
  description: string;
  confirmLabel: string;
  change: Record<string, unknown>;
}

/** What one day looks like to someone who may not change it. */
const DayView = ({ tracker, day }: { tracker: Tracker; day: string }) => (
  <ul className="divide-y border-y">
    {tracker.habits.map((habit) => (
      <li key={habit.key} className="flex items-baseline justify-between gap-4 py-3">
        <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{habit.name}</span>
        <span className={cn("shrink-0", isHabitDone(tracker, habit, day) && "font-bold text-primary")}>
          {describeCount(dayCount(tracker, habit, day), habit.unit)}
          {isHabitDone(tracker, habit, day) && ", done"}
        </span>
      </li>
    ))}
  </ul>
);

const planState = (plan: ReadingPlan, today: string) => {
  if (plan.stopped_at) return `Stopped on ${formatDay(plan.stopped_at)}.`;
  if (plan.finished_at) return `Finished on ${formatDay(plan.finished_at)}.`;
  if (plan.anchor.day > today) return `Starts on ${formatDay(plan.anchor.day)}. Finish by ${formatDay(plan.end_day)}.`;
  const reading = planDays(plan, today)[0];
  const left = plan.position < reading.to ? `Today: ${describeReading(plan, plan.position, reading.to)}.` : "Finished for today.";
  return `${left} Finish by ${formatDay(plan.end_day)}.`;
};

const Heading = ({ id, children }: { id: string; children: string }) => (
  <h2 id={id} className="text-3xl font-extrabold sm:text-4xl">
    {children}
  </h2>
);

const Record = ({ record, today, isSuper }: { record: MemberRecord; today: string; isSuper: boolean }) => {
  const { person, tracker, plans, wealth, reports, can_edit: canEdit } = record;
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [day, setDay] = useState(today);
  const [allMoney, setAllMoney] = useState(false);

  const send = async (body: object) => {
    const saved = await unwrap(api.patch<MemberRecord>(`corner/members/${person.id}`, body));
    queryClient.setQueryData(["corner-member", person.id], saved);
    // The super admin may be in the Corner too, and the list shows some of this.
    await Promise.all(["corner-members", "tracker", "reading-plans", "wealth"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  };
  const change = useMutation({
    mutationFn: send,
    onSuccess: () => {
      toast.success("Saved.");
      setDialog(null);
      setQuestion(null);
    },
    onError: (error) => toast.error(error.message),
  });
  const saveMoney = async (body: object) => {
    await send(body);
    toast.success("Saved.");
    setDialog(null);
  };

  const { commitment } = tracker;
  const streak = fullDays(tracker, today);
  const worth = latestWorth(wealth.entries);
  const reasons = Object.entries(tracker.days)
    .flatMap(([missed, { review, verdict }]) => (review ? [{ day: missed, review, verdict }] : []))
    .sort((a, b) => b.day.localeCompare(a.day));
  const ordered = [...plans].sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || b.created_at.localeCompare(a.created_at));
  const plan = dialog && "id" in dialog ? plans.find((item) => item.id === dialog.id) : undefined;
  const entry = dialog?.kind === "money" ? wealth.entries.find((item) => item.id === dialog.id) : undefined;
  const has = (kind: PlanKind) => hasOwnPlan(plans, kind);

  return (
    <>
      <section className="grid gap-8 rounded-[2rem] bg-brand p-6 text-white sm:p-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0">
          <div className="flex items-center gap-5">
            <PersonPhoto name={person.name} photo={person.photo} className="h-20 w-20 rounded-3xl text-2xl" />
            <div className="min-w-0">
              <h2 className="text-3xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-5xl">{person.name}</h2>
              {isSuper && person.email && <p className="mt-1 [overflow-wrap:anywhere]">{person.email}</p>}
            </div>
          </div>
          {!commitment ? (
            <p className="mt-8 text-lg">They have not signed the commitment. They can't go on until they do.</p>
          ) : (
            <div className="mt-8 space-y-3 text-lg">
              <p>
                Signed by {commitment.name} on {formatDay(commitment.signed_day)}.{!isCommitted(tracker, today) && " The year has passed, so they must sign again."}
              </p>
              <p>
                Goal: <strong className="text-flame">{dollars(commitment.goal_usd)}</strong>. {worth ? `Worth ${dollars(worth.usd)} on ${formatDay(worth.day)}.` : "They have not written what they are worth."}
              </p>
              {isSuper && <p className="[overflow-wrap:anywhere]">Why: {commitment.why}</p>}
            </div>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            {person.id !== user?.id && <WriteMessage person={person} role={isSuper ? "super" : "admin"} className="bg-flame text-flame-foreground hover:bg-flame" />}
            {canEdit && (
              <Button size="lg" variant="outline" onClick={() => setDialog({ kind: "habits" })}>
                <SlidersHorizontal /> Change the goals
              </Button>
            )}
            {canEdit && commitment && (
              <Button size="lg" variant="outline" onClick={() => setDialog({ kind: "commitment" })}>
                <Pencil /> Change the commitment
              </Button>
            )}
          </div>
        </div>
        <div className="self-end">
          <p className="type-massive text-[clamp(6rem,14vw,11rem)] tabular-nums">{streak}</p>
          <p className="mt-3 text-xl font-bold">
            full {streak === 1 ? "day" : "days"} in a row, {rankAt(streak).rank.name}
          </p>
          {canEdit && (
            <div className="mt-6">
              <StreakButtons person={person} today={today} streak={streak} lost={streakBefore(tracker, today)?.streak ?? 0} />
            </div>
          )}
        </div>
      </section>

      {commitment && (
        <div className="mt-16">
          <PersonReport tracker={tracker} today={today} name={person.name} />
        </div>
      )}

      <div className="mt-16 grid gap-14 lg:grid-cols-2 lg:gap-20">
        <section aria-labelledby="member-weeks">
          <Heading id="member-weeks">The last five weeks</Heading>
          <div className="mt-6">
            <Weeks tracker={tracker} today={today} />
          </div>
        </section>
        <section aria-labelledby="member-day">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <Heading id="member-day">One day</Heading>
            <Input type="date" aria-label="Day" required max={today} className="w-auto" value={day} onChange={(event) => event.target.value && setDay(event.target.value)} />
          </div>
          {canEdit ? (
            <CorrectDay key={day} tracker={tracker} day={day} withReason={isSuper} saving={change.isPending} onSave={(counts, review) => change.mutate({ action: "day", day, counts, review })} />
          ) : (
            <DayView tracker={tracker} day={day} />
          )}
        </section>
      </div>

      <PastSeasons tracker={tracker} today={today} />

      {isSuper && (
        <section className="mt-16" aria-labelledby="member-reasons">
          <Heading id="member-reasons">Reasons for missed days</Heading>
          {reasons.length === 0 ? (
            <p className="mt-6 text-lg">They have not written any.</p>
          ) : (
            <ol className="mt-6 max-h-[36rem] divide-y overflow-y-auto border-y">
              {reasons.map((item) => (
                <li key={item.day} className="grid gap-x-6 gap-y-3 py-5 sm:grid-cols-[9rem_1fr] lg:grid-cols-[9rem_1fr_auto]">
                  <div>
                    <p className="font-bold">{formatDay(item.day)}</p>
                    {item.verdict && <p className="text-muted-foreground">{VERDICTS[item.verdict]}</p>}
                  </div>
                  <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{item.review}</p>
                  <DecideDay member={person} day={item.day} verdict={item.verdict} streak={restoredDays(tracker, item.day, today)} />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <section className="mt-16" aria-labelledby="member-plans">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Heading id="member-plans">Reading plans</Heading>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {!has("bible") && (
                <Button onClick={() => setDialog({ kind: "new-plan", plan: "bible" })}>
                  <BookOpen /> New Bible plan
                </Button>
              )}
              {!has("book") && (
                <Button onClick={() => setDialog({ kind: "new-plan", plan: "book" })}>
                  <BookPlus /> New book plan
                </Button>
              )}
            </div>
          )}
        </div>
        {plans.length === 0 && <p className="mt-6 text-lg">They have no reading plan.</p>}
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {ordered.map((item) => (
            <li key={item.id} className={cn("flex flex-col gap-4 rounded-3xl p-6", isActive(item) ? "bg-sky text-sky-foreground" : "bg-card")}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-xl font-extrabold [overflow-wrap:anywhere]">{item.title}</h3>
                  {item.challenge_id && <p className="font-semibold">Challenge for all billionaires</p>}
                  {item.author && <p className="[overflow-wrap:anywhere]">{item.author}</p>}
                </div>
                <p className="text-4xl font-extrabold leading-none tabular-nums">{Math.floor((item.position / item.total) * 100)}%</p>
              </div>
              <div className="flex-1 space-y-2">
                <p>
                  {item.position} of {item.total} {item.kind === "bible" ? "chapters" : "pages"}. {planState(item, today)}
                </p>
                {item.stop_reason && <p className="[overflow-wrap:anywhere]">Why it stopped: {item.stop_reason}</p>}
                {item.extend_reason && <p className="[overflow-wrap:anywhere]">Why it got more time: {item.extend_reason}</p>}
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <Button aria-label={`Change ${item.title}`} onClick={() => setDialog({ kind: "plan", id: item.id })}>
                    <Pencil /> Change
                  </Button>
                  {isSuper && (
                    <Button variant="outline" aria-label={`Notes on ${item.title}`} onClick={() => setDialog({ kind: "notes", id: item.id })}>
                      <NotebookPen /> Notes
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16" aria-labelledby="member-reports">
        <Heading id="member-reports">Reports on the manual</Heading>
        {reports.length === 0 ? (
          <p className="mt-6 text-lg">They have not written any.</p>
        ) : (
          <ol className="mt-6 max-h-[42rem] divide-y overflow-y-auto border-y">
            {reports.map((report) => (
              <li key={report.chapter_id} className="space-y-3 py-5">
                <div>
                  <h3 className="text-xl font-extrabold [overflow-wrap:anywhere]">{report.title}</h3>
                  <p className="text-muted-foreground">{formatDay(report.updated_at)}</p>
                </div>
                <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{report.learned}</p>
                <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">
                  <strong>What they will do: </strong>
                  {report.action}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-16 grid gap-14 lg:grid-cols-2 lg:gap-20">
        <section aria-labelledby="member-month">
          <Heading id="member-month">This month</Heading>
          <div className="mt-6">
            <MonthTotals tracker={tracker} today={today} />
          </div>
        </section>
        <section aria-labelledby="member-money">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Heading id="member-money">Money</Heading>
            {canEdit && (
              <Button onClick={() => setDialog({ kind: "add-money" })}>
                <Plus /> Add an entry
              </Button>
            )}
          </div>
          {wealth.entries.length === 0 && <p className="mt-6 text-lg">Nothing is written down yet.</p>}
          <ul className="mt-6 divide-y border-y empty:hidden">
            {(allMoney ? wealth.entries : wealth.entries.slice(0, SHOWN)).map((item) => (
              <MoneyLine
                key={item.id}
                entry={item}
                canEdit={canEdit}
                onEdit={() => setDialog({ kind: "money", id: item.id })}
                onDelete={() =>
                  setQuestion({
                    title: "Delete this entry?",
                    description: `${kindName(item.kind)}, ${dollars(item.usd)}, ${formatDay(item.day)}. It can't be brought back.`,
                    confirmLabel: "Delete",
                    change: { action: "delete-money", id: item.id },
                  })
                }
              />
            ))}
          </ul>
          {!allMoney && wealth.entries.length > SHOWN && (
            <Button variant="secondary" className="mt-5" onClick={() => setAllMoney(true)}>
              Show all {wealth.entries.length}
            </Button>
          )}
        </section>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-2xl">
          {dialog && (
            <DialogHeader>
              <DialogTitle className="text-3xl">{TITLES[dialog.kind]}</DialogTitle>
              <DialogDescription>
                {dialog.kind === "habits" ? `For ${person.name}. A goal you change here becomes the least they may choose.` : plan ? `${plan.title}, ${person.name}` : `For ${person.name}`}
              </DialogDescription>
            </DialogHeader>
          )}
          {dialog?.kind === "habits" && (
            <EditHabits habits={tracker.habits} least={tracker.least} free saveLabel="Save the goals" saving={change.isPending} onSave={(habits) => change.mutate({ action: "habits", today, habits })} />
          )}
          {dialog?.kind === "commitment" && commitment && (
            <CorrectCommitment
              commitment={commitment}
              withReason={isSuper}
              saving={change.isPending}
              onSave={(values) => change.mutate({ action: "commitment", ...values })}
              onSignAgain={() =>
                setQuestion({
                  title: `Ask ${person.name} to sign again?`,
                  description: "Their goal and their reason are deleted, and the Corner stays closed to them until they sign. Their habits, plans and money stay.",
                  confirmLabel: "Ask them to sign again",
                  change: { action: "sign-again" },
                })
              }
            />
          )}
          {dialog?.kind === "new-plan" && <NewPlan kind={dialog.plan} today={today} onSave={(values) => send({ action: "add-plan", plan: values })} onDone={() => setDialog(null)} />}
          {dialog?.kind === "plan" && plan && (
            <CorrectPlan
              plan={plan}
              saving={change.isPending}
              onSave={(values) => change.mutate({ action: "plan", id: plan.id, today, ...values })}
              onDelete={() =>
                setQuestion({
                  title: `Delete ${plan.title}?`,
                  description: "The plan and every note written in it are deleted. They can't be brought back.",
                  confirmLabel: "Delete the plan",
                  change: { action: "delete-plan", id: plan.id },
                })
              }
            />
          )}
          {dialog?.kind === "notes" && plan && <PlanNotes plan={plan} member={person.id} />}
          {dialog?.kind === "add-money" && <MoneyForm today={today} rate={wealth.rate} onSave={(values) => saveMoney({ action: "add-money", entry: values })} />}
          {entry && <MoneyForm today={today} rate={wealth.rate} entry={entry} onSave={(values) => saveMoney({ action: "money", id: entry.id, entry: values })} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={question !== null}
        title={question?.title ?? ""}
        description={question?.description ?? ""}
        confirmLabel={question?.confirmLabel ?? ""}
        destructive
        busy={change.isPending}
        onConfirm={() => question && change.mutate(question.change)}
        onClose={() => setQuestion(null)}
      />
    </>
  );
};

const MoneyLine = ({ entry, canEdit, onEdit, onDelete }: { entry: MoneyEntry; canEdit: boolean; onEdit: () => void; onDelete: () => void }) => {
  const name = `${kindName(entry.kind)} ${dollars(entry.usd)}`;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{kindName(entry.kind)}</p>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {formatDay(entry.day)}
          {entry.currency === "NGN" && `, ₦${entry.amount.toLocaleString("en-US")}`}
          {entry.note && `, ${entry.note}`}
        </p>
      </div>
      <p className={cn("text-xl font-extrabold tabular-nums", entry.usd < 0 && "text-destructive")}>{dollars(entry.usd)}</p>
      {canEdit && (
        <div className="flex gap-1">
          <Button variant="secondary" size="icon" aria-label={`Correct ${name}`} onClick={onEdit}>
            <Pencil />
          </Button>
          <Button variant="secondary" size="icon" aria-label={`Delete ${name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      )}
    </li>
  );
};

/** Takes someone out of the Corner. Their record stays, in case they come back. */
const RemoveMember = ({ person }: { person: MemberRecord["person"] }) => {
  const router = useRouter();
  const access = useCornerAccess();
  const [asking, setAsking] = useState(false);
  return (
    <div className="mt-16 border-t pt-8">
      <Button variant="outline" onClick={() => setAsking(true)}>
        <UserMinus /> Remove from the Corner
      </Button>
      <ConfirmDialog
        open={asking}
        destructive
        busy={access.isPending}
        title={`Remove ${person.name} from the Corner?`}
        description="They can no longer open it, but they can ask to join again. What they recorded is kept."
        confirmLabel="Remove"
        onConfirm={() => access.mutate({ person, approved: false }, { onSuccess: () => router.push("/billionaires-corner/members") })}
        onClose={() => setAsking(false)}
      />
    </div>
  );
};

const CornerMemberRecord = ({ serverDay, role, id }: { serverDay: string; role: CornerRole; id: string }) => {
  const today = useToday(serverDay);
  const { data, error, refetch } = useQuery({ queryKey: ["corner-member", id], queryFn: () => unwrap(api.get<MemberRecord>(`corner/members/${id}`)) });
  return (
    <CornerFrame title="Billionaires" intro={role === "super" ? "You see everything this billionaire writes, and you can correct it." : "You see this billionaire's habits, reading plans and money, and you can correct them. Their reasons and notes are for the super admin."}>
      <TransitionLink href="/billionaires-corner/members" label="Billionaires" className="mb-6 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" /> All billionaires
      </TransitionLink>
      {error ? (
        <div>
          <p className="text-lg">{error.message}</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : data ? (
        <>
          <Record record={data} today={today} isSuper={role === "super"} />
          {data.can_remove && <RemoveMember person={data.person} />}
        </>
      ) : (
        <p className="text-lg text-muted-foreground">Loading this billionaire...</p>
      )}
    </CornerFrame>
  );
};

export default CornerMemberRecord;
