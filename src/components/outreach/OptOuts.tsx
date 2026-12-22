"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { Panel } from "@/components/outreach/parts";
import { OPT_OUTS_KEY, useOptOuts } from "@/components/outreach/useOutreach";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { showAddress } from "@/lib/contacts";
import type { OptOut } from "@/lib/outreach";

/** People who asked not to get ministry messages. The server leaves them out of every send. */
export const OptOuts = () => {
  const queryClient = useQueryClient();
  const { data = [], isPending, isError } = useOptOuts();
  const [value, setValue] = useState("");
  const [allowing, setAllowing] = useState<OptOut | null>(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: OPT_OUTS_KEY });
  const onError = (error: Error) => toast.error(error.message);

  const add = useMutation({
    mutationFn: () => unwrap(api.post("opt-outs", { channel: value.includes("@") ? "email" : "whatsapp", to: value })),
    onSuccess: () => {
      toast.success("They will not be messaged again.");
      setValue("");
      return reload();
    },
    onError,
  });
  const allow = useMutation({
    mutationFn: (item: OptOut) => unwrap(api.remove(`opt-outs?channel=${item.channel}&to=${encodeURIComponent(item.to)}`)),
    onSuccess: () => {
      setAllowing(null);
      return reload();
    },
    onError,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Panel title="Someone asked to stop">
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="opt-out">Email address or phone number</Label>
            <Input id="opt-out" required value={value} onChange={(event) => setValue(event.target.value)} />
          </div>
          <Button type="submit" disabled={add.isPending}>Stop messages to them</Button>
          <p className="text-sm text-muted-foreground">
            People who press the link in an email are added by themselves. Add people here who reply STOP on WhatsApp.
          </p>
        </form>
      </Panel>
      <Panel title="Opted out">
        {isPending ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : isError ? (
          <p>We could not load the list. Reload the page to try again.</p>
        ) : data.length === 0 ? (
          <p className="text-muted-foreground">Nobody has opted out.</p>
        ) : (
          <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {data.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{showAddress(item.channel, item.to)}</span>
                  <span className="block text-sm text-muted-foreground">{item.channel === "email" ? "Email" : "WhatsApp"}, since {format(new Date(item.created_at), "d MMM yyyy")}</span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => setAllowing(item)}>Allow again</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <ConfirmDialog
        open={allowing !== null}
        busy={allow.isPending}
        title={`Message ${allowing ? showAddress(allowing.channel, allowing.to) : ""} again?`}
        description="Only do this when the person has asked to get messages again."
        confirmLabel="Allow messages"
        onConfirm={() => allowing && allow.mutate(allowing)}
        onClose={() => setAllowing(null)}
      />
    </div>
  );
};
