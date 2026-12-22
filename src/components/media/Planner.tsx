"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Board } from "@/components/media/Board";
import { MonthView } from "@/components/media/MonthView";
import { LoadState, Pills, useTeam, useTeamList } from "@/components/media/shared";
import { emptyTask, TaskDialog, type TaskDraft } from "@/components/media/TaskDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { nigeriaDay } from "@/lib/dates";
import type { MediaService, MediaTask } from "@/lib/media";
import type { Program } from "@/lib/programs";

const VIEWS = [
  { key: "board", label: "Board" },
  { key: "month", label: "Calendar" },
] as const;
const WHOSE = [
  { key: "all", label: "Everyone's" },
  { key: "mine", label: "Mine" },
] as const;

export const Planner = () => {
  const { user } = useAuth();
  const team = useTeam();
  const { items, isPending, isError, reload, add, change, remove } = useTeamList<MediaTask>("media_tasks");
  const services = useTeamList<MediaService>("media_services").items;
  const { data: programs = [] } = useQuery({ queryKey: ["programs"], queryFn: () => unwrap(api.get<Program[]>("programs")) });
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("board");
  const [whose, setWhose] = useState<(typeof WHOSE)[number]["key"]>("all");
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const today = nigeriaDay();

  // The soonest deadline comes first; jobs without one go last.
  const tasks = items
    .filter((task) => whose === "all" || task.assignee_id === user?.id)
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const close = { onSuccess: () => setDraft(null) };
  const save = ({ id, ...task }: TaskDraft) => (id ? change.mutate({ id, ...task }, close) : add.mutate(task, close));

  if (isPending || isError) return <LoadState isError={isError} onRetry={reload} />;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Pills label="View" value={view} onChange={setView} items={VIEWS} />
          <Pills label="Whose jobs" value={whose} onChange={setWhose} items={WHOSE} />
        </div>
        <Button size="lg" onClick={() => setDraft(emptyTask())}>
          <Plus /> New job
        </Button>
      </div>
      {view === "board" ? (
        <Board tasks={tasks} team={team} today={today} onOpen={setDraft} onAdd={(stage) => setDraft(emptyTask({ stage }))} onMove={(task, stage) => change.mutate({ id: task.id, stage })} />
      ) : (
        <MonthView tasks={tasks} services={services} programs={programs} today={today} onOpen={setDraft} onAdd={(due) => setDraft(emptyTask({ due }))} />
      )}
      <TaskDialog
        task={draft}
        team={team}
        busy={add.isPending || change.isPending || remove.isPending}
        onSave={save}
        onRemove={(id) => remove.mutate(id, close)}
        onClose={() => setDraft(null)}
      />
    </>
  );
};
