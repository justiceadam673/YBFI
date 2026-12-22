"use client";

import { type DragEvent, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, ExternalLink, Plus } from "lucide-react";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { formatDay } from "@/lib/dates";
import { labelOf, type MediaTask, type Stage, STAGES, TASK_KINDS, type Teammate } from "@/lib/media";
import { cn } from "@/lib/utils";

const stageColours: Record<Stage, string> = {
  idea: "bg-sky text-sky-foreground",
  doing: "bg-brand text-white",
  review: "bg-flame text-flame-foreground",
  posted: "bg-ink text-white",
};

interface BoardProps {
  tasks: MediaTask[];
  team: Teammate[];
  today: string;
  onOpen: (task: MediaTask) => void;
  onAdd: (stage: Stage) => void;
  onMove: (task: MediaTask, stage: Stage) => void;
}

/** The team's jobs in four columns. Cards are dragged with a mouse, or moved on with their button on a phone. */
export const Board = ({ tasks, team, today, onOpen, onAdd, onMove }: BoardProps) => {
  const reducedMotion = useCalmMotion();
  const [over, setOver] = useState<Stage | null>(null);

  const drop = (event: DragEvent, stage: Stage) => {
    event.preventDefault();
    setOver(null);
    const task = tasks.find((item) => item.id === event.dataTransfer.getData("text/plain"));
    if (task && task.stage !== stage) onMove(task, stage);
  };

  return (
    <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
      {STAGES.map((stage, stageIndex) => {
        const cards = tasks.filter((task) => task.stage === stage.key);
        const next = STAGES[stageIndex + 1];
        return (
          <section
            key={stage.key}
            aria-label={stage.label}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(stage.key);
            }}
            onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(null)}
            onDrop={(event) => drop(event, stage.key)}
            className={cn(
              "flex w-[82vw] max-w-sm shrink-0 snap-start flex-col rounded-3xl bg-secondary p-3 outline-dashed outline-4 -outline-offset-4 outline-transparent transition-colors duration-300 lg:min-h-[28rem] lg:w-auto lg:max-w-none",
              over === stage.key && "outline-primary"
            )}
          >
            <div className={cn("flex items-end justify-between rounded-2xl p-4", stageColours[stage.key])}>
              <h3 className="text-xl font-extrabold">{stage.label}</h3>
              <span className="type-massive text-5xl tabular-nums">{cards.length}</span>
            </div>
            <ul className="mt-3 space-y-3">
              {cards.map((task) => {
                const person = team.find((item) => item.id === task.assignee_id);
                const late = task.due !== null && task.due < today && task.stage !== "posted";
                return (
                  <motion.li key={task.id} layout={!reducedMotion} layoutId={reducedMotion ? undefined : `task-${task.id}`} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
                    <div
                      draggable
                      onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)}
                      onDragEnd={() => setOver(null)}
                      className="rounded-2xl bg-card p-4 lg:cursor-grab lg:active:cursor-grabbing"
                    >
                      <button
                        type="button"
                        onClick={() => onOpen(task)}
                        className="block w-full rounded-lg text-left focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span className="text-sm font-medium text-primary">{labelOf(TASK_KINDS, task.kind)}</span>
                        <span className="mt-1 block text-lg font-bold leading-tight [overflow-wrap:anywhere]">{task.title}</span>
                        {task.due && (
                          <span className={cn("mt-2 block text-sm", late ? "font-bold text-destructive dark:text-red-400" : "text-muted-foreground")}>
                            {late ? "Late, was needed by" : "Needed by"} {formatDay(task.due)}
                          </span>
                        )}
                      </button>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 text-sm">
                          {person && <PersonPhoto name={person.name} photo={person.avatar_url} className="h-8 w-8 rounded-full text-xs" />}
                          <span className="truncate">{person?.name ?? (task.assignee_id ? "Someone who left" : "Nobody yet")}</span>
                        </span>
                        <span className="flex shrink-0 gap-1">
                          {task.link && (
                            <a
                              href={task.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open the file for ${task.title}`}
                              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-secondary"
                            >
                              <ExternalLink className="h-5 w-5" />
                            </a>
                          )}
                          {next && (
                            <button
                              type="button"
                              onClick={() => onMove(task, next.key)}
                              aria-label={`Move ${task.title} to ${next.label}`}
                              title={`Move to ${next.label}`}
                              className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary transition-colors hover:bg-flame hover:text-flame-foreground"
                            >
                              <ArrowRight className="h-5 w-5" />
                            </button>
                          )}
                        </span>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => onAdd(stage.key)}
              className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-2xl font-semibold text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <Plus className="h-5 w-5" /> Add a job
            </button>
          </section>
        );
      })}
    </div>
  );
};
