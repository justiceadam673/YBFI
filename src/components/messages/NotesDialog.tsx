"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, RefreshCw, X } from "lucide-react";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { clock, MAX_POINT_CHARS, MAX_POINTS, MAX_SUMMARY_CHARS, readClock, type ListeningStatus, type Point } from "@/lib/teachings";

type Answer = { status: ListeningStatus; error: string | null; notes: { summary: string; points: Point[] } | null };
type Row = { key: number; time: string; text: string };

const CHECK_EVERY_MS = 10_000;
let nextKey = 0;
const toRow = ([at, text]: Point): Row => ({ key: nextKey++, time: clock(at), text });

const WAITING = "This recording is waiting to be written down. A long one takes a few minutes, or longer when Google's free AI is busy. You can close this page.";

const statusText: Record<ListeningStatus, string> = {
  none: WAITING,
  waiting: WAITING,
  working: "Listening to the recording now. You can close this page.",
  done: "",
  failed: "",
};

/** Lets an admin read and correct what GospelBuddy knows about one message. */
export function NotesDialog({ message, onClose }: { message: { id: string; title: string }; onClose: () => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [starting, setStarting] = useState(false);
  const path = `recordings/${message.id}`;

  const load = useCallback(async () => {
    const { data, error } = await api.get<Answer>(path);
    if (error) return setProblem(error.message);
    setProblem(null);
    setAnswer(data);
  }, [path]);

  useEffect(() => {
    load();
  }, [load]);

  // What the admin is typing is never replaced by a later answer.
  useEffect(() => {
    if (!answer || changed) return;
    setSummary(answer.notes?.summary ?? "");
    setRows((answer.notes?.points ?? []).map(toRow));
  }, [answer, changed]);

  const busy = answer !== null && answer.status !== "done" && answer.status !== "failed";
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(load, CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [busy, load]);

  const edit = (key: number, fields: Partial<Row>) => {
    setChanged(true);
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...fields } : row)));
  };

  const save = async () => {
    const points: Point[] = [];
    for (const row of rows) {
      if (!row.text.trim()) continue;
      const at = readClock(row.time);
      if (at === null) {
        toast({ title: `"${row.time}" is not a time`, description: "Write minutes and seconds, such as 12:30, or 1:05:20 after the first hour.", variant: "destructive" });
        return;
      }
      points.push([at, row.text.trim()]);
    }
    setSaving(true);
    const { error } = await api.put(path, { summary, points });
    setSaving(false);
    if (error) {
      toast({ title: "The notes were not saved", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Notes saved", description: "GospelBuddy uses them from now on." });
    onClose();
  };

  const rewrite = async () => {
    setStarting(true);
    const { error } = await api.post(path);
    setStarting(false);
    setAsking(false);
    if (error) {
      toast({ title: "Could not start", description: error.message, variant: "destructive" });
      return;
    }
    setChanged(false);
    await load();
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-3xl">What GospelBuddy knows</DialogTitle>
            <DialogDescription className="text-base [overflow-wrap:anywhere]">
              Notes on &quot;{message.title}&quot;. An AI wrote them from the recording, so please correct anything it misheard.
            </DialogDescription>
          </DialogHeader>

          {problem && <p role="alert" className="font-semibold text-destructive">{problem}</p>}
          {!answer && !problem && <Loader2 className="mx-auto my-8 animate-spin" aria-label="Loading" />}

          {answer && (
            <div className="space-y-5">
              {statusText[answer.status] && (
                <p role="status" className="rounded-2xl bg-secondary p-4 font-semibold">{statusText[answer.status]}{answer.notes && " Until then, GospelBuddy uses the notes below."}</p>
              )}
              {answer.status === "failed" && <p role="alert" className="rounded-2xl bg-secondary p-4 font-semibold">{answer.error}</p>}
              {answer.status === "done" && !answer.notes?.points.length && (
                <p className="rounded-2xl bg-secondary p-4 font-semibold">No teaching was found in this recording, so GospelBuddy does not use it. You can add points yourself.</p>
              )}

              <label className="block">
                <span className="mb-2 block font-bold">What it is about</span>
                <Textarea className="[field-sizing:content]" maxLength={MAX_SUMMARY_CHARS} value={summary} onChange={(e) => { setChanged(true); setSummary(e.target.value); }} />
              </label>

              <fieldset>
                <legend className="font-bold">What is taught, and when</legend>
                <ul className="mt-2 space-y-4">
                  {rows.map((row, i) => (
                    <li key={row.key} className="flex items-start gap-2">
                      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
                        <Input aria-label={`Time of point ${i + 1}`} className="w-28 shrink-0 tabular-nums" value={row.time} onChange={(e) => edit(row.key, { time: e.target.value })} />
                        <Textarea aria-label={`Point ${i + 1}`} className="[field-sizing:content]" maxLength={MAX_POINT_CHARS} value={row.text} onChange={(e) => edit(row.key, { text: e.target.value })} />
                      </div>
                      <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Remove point ${i + 1}`} onClick={() => { setChanged(true); setRows((all) => all.filter((r) => r.key !== row.key)); }}>
                        <X />
                      </Button>
                    </li>
                  ))}
                </ul>
                {rows.length < MAX_POINTS && (
                  <Button variant="outline" className="mt-4" onClick={() => { setChanged(true); setRows((all) => [...all, { key: nextKey++, time: "", text: "" }]); }}>
                    <Plus /> Add a point
                  </Button>
                )}
              </fieldset>

              <div className="flex flex-wrap gap-3">
                <Button size="lg" onClick={save} disabled={saving || !changed}>
                  {saving && <Loader2 className="animate-spin" />} Save the notes
                </Button>
                {!busy && (
                  <Button size="lg" variant="outline" onClick={() => (answer.notes ? setAsking(true) : rewrite())} disabled={starting}>
                    <RefreshCw /> {answer.status === "failed" ? "Try again" : "Write them anew"}
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={asking}
        busy={starting}
        title="Write these notes anew?"
        description="The AI writes new notes from the recording. They replace the ones here, with any corrections you made."
        confirmLabel="Write them anew"
        onConfirm={rewrite}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
