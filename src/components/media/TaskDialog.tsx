"use client";

import { type FormEvent, useState } from "react";
import { Trash2 } from "lucide-react";
import { PersonPick, Pick } from "@/components/media/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type MediaTask, STAGES, TASK_KINDS, type Teammate } from "@/lib/media";

export type TaskDraft = Omit<MediaTask, "id"> & { id?: string };

export const emptyTask = (changes: Partial<TaskDraft> = {}): TaskDraft => ({
  title: "", kind: "flyer", stage: "idea", due: null, assignee_id: null, link: null, notes: null, ...changes,
});

interface TaskFormProps {
  start: TaskDraft;
  team: Teammate[];
  busy: boolean;
  onSave: (task: TaskDraft) => void;
  onRemove: (id: string) => void;
}

const TaskForm = ({ start, team, busy, onSave, onRemove }: TaskFormProps) => {
  const [task, setTask] = useState(start);
  const [sure, setSure] = useState(false);
  const set = (changes: Partial<TaskDraft>) => setTask((current) => ({ ...current, ...changes }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(task);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="task-title">What needs doing?</Label>
        <Input id="task-title" required maxLength={200} placeholder="Flyer for Sunday's service" value={task.title} onChange={(event) => set({ title: event.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="task-kind">Type</Label>
          <Pick id="task-kind" value={task.kind} onChange={(kind) => set({ kind })} items={TASK_KINDS} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-stage">Stage</Label>
          <Pick id="task-stage" value={task.stage} onChange={(stage) => set({ stage })} items={STAGES} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-person">Who is on it?</Label>
          <PersonPick id="task-person" team={team} value={task.assignee_id} onChange={(assignee_id) => set({ assignee_id })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-due">Needed by</Label>
          <Input id="task-due" type="date" value={task.due ?? ""} onChange={(event) => set({ due: event.target.value || null })} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="task-link">Link to the file (optional)</Label>
        <Input id="task-link" type="url" placeholder="https://drive.google.com/..." value={task.link ?? ""} onChange={(event) => set({ link: event.target.value || null })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="task-notes">Notes (optional)</Label>
        <Textarea id="task-notes" rows={3} maxLength={3000} value={task.notes ?? ""} onChange={(event) => set({ notes: event.target.value || null })} />
      </div>
      <div className="flex gap-3">
        <Button type="submit" size="lg" className="flex-1" disabled={busy}>
          {busy ? "Saving..." : task.id ? "Save changes" : "Add to the plan"}
        </Button>
        {task.id && (
          <Button type="button" size="lg" variant={sure ? "destructive" : "secondary"} disabled={busy} onClick={() => (sure ? onRemove(task.id!) : setSure(true))}>
            <Trash2 /> {sure ? "Delete for good" : "Delete"}
          </Button>
        )}
      </div>
    </form>
  );
};

interface TaskDialogProps extends Omit<TaskFormProps, "start"> {
  task: TaskDraft | null;
  onClose: () => void;
}

export const TaskDialog = ({ task, onClose, ...form }: TaskDialogProps) => (
  <Dialog open={task !== null} onOpenChange={(next) => !next && onClose()}>
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle className="text-3xl">{task?.id ? "Edit job" : "New job"}</DialogTitle>
        <DialogDescription>The whole media team sees it.</DialogDescription>
      </DialogHeader>
      {task && <TaskForm key={task.id ?? "new"} start={task} {...form} />}
    </DialogContent>
  </Dialog>
);
