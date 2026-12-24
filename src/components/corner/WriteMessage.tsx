"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useSendMessage } from "@/hooks/useCornerMessages";
import type { CornerPerson, CornerRole } from "@/lib/corner";
import { MESSAGE_LIMIT } from "@/lib/cornerMessages";

interface WriteMessageProps {
  /** Left out to write to everyone in the Corner. */
  person?: Pick<CornerPerson, "id" | "name">;
  role: CornerRole;
  className?: string;
}

/** A button with which a leader of the Corner writes to one billionaire or to all of them. */
export const WriteMessage = ({ person, role, className }: WriteMessageProps) => {
  const send = useSendMessage();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const label = person ? `Write to ${person.name}` : "Write to all billionaires";
  return (
    <>
      <Button size="lg" className={className} onClick={() => setOpen(true)}>
        <Send /> {person ? "Send a message" : label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-3xl [overflow-wrap:anywhere]">{label}</DialogTitle>
            <DialogDescription>
              {person ? "They see it in the Corner with your name, and get it by email too." : "Everyone in the Corner sees it there with your name. It is not emailed."}
              {role === "admin" && " The super admin can read it as well."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              send.mutate(
                { to: person?.id ?? null, body },
                {
                  onSuccess: ({ people }) => {
                    toast.success(person ? `Sent to ${person.name}.` : `Sent to ${people} ${people === 1 ? "billionaire" : "billionaires"}.`);
                    setBody("");
                    setOpen(false);
                  },
                },
              );
            }}
          >
            <Textarea aria-label="Your message" required rows={8} maxLength={MESSAGE_LIMIT} value={body} onChange={(event) => setBody(event.target.value)} />
            <Button type="submit" size="lg" disabled={send.isPending || !body.trim()}>
              <Send /> {send.isPending ? "Sending..." : "Send"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
