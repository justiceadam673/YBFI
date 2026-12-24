"use client";

import { api } from "@/lib/api";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ParticipantTag from "@/components/ParticipantTag";
import { type Participant, toTagData } from "@/lib/participants";

type Row = Participant & { tag_notified_at: string | null; tag_notice_seen_at: string | null };

const TagNotice = () => {
  const { user, profile } = useAuth();
  const [row, setRow] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Nothing is open to someone who still has to give their details.
    if (!user || !profile?.gender) return;
    let cancelled = false;
    (async () => {
      const { data } = await api.get<Row[]>("registrations?mine=1");
      const record = (data ?? [])
        .filter((r) => r.tag_status === "approved" && r.tag_notified_at && !r.tag_notice_seen_at)
        .sort((a, b) => b.tag_notified_at!.localeCompare(a.tag_notified_at!))[0];
      if (!cancelled && record) {
        setRow(record);
        setOpen(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, profile?.gender]);

  const dismiss = async () => {
    setOpen(false);
    if (row) {
      await api.patch(`registrations/${row.id}`, { notice_seen: true });
    }
  };

  if (!row) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : dismiss())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-3xl">Your tag is approved</DialogTitle>
          <DialogDescription>
            Download it and bring it with you{row.programs?.title ? ` to ${row.programs.title}` : ""}.
          </DialogDescription>
        </DialogHeader>
        <ParticipantTag data={toTagData(row)} allowUpload={false} allowDownload />
        <Button variant="secondary" onClick={dismiss}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default TagNotice;
