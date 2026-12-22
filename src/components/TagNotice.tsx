"use client";

import { api } from "@/lib/api";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ParticipantTag, { ParticipantTagData } from "@/components/ParticipantTag";

interface Row {
  id: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination: string | null;
  participant_code: string | null;
  photo_url: string | null;
  role: string | null;
  tag_status: string | null;
  programs?: { title: string; image_url: string | null; start_date: string; end_date: string; location: string | null } | null;
}

const TagNotice = () => {
  const { user } = useAuth();
  const [row, setRow] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await api.get<(Row & { tag_notified_at: string | null; tag_notice_seen_at: string | null })[]>("registrations?mine=1");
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
  }, [user]);

  const dismiss = async () => {
    setOpen(false);
    if (row) {
      await api.patch(`registrations/${row.id}`, { notice_seen: true });
    }
  };

  if (!row) return null;

  const tag: ParticipantTagData = {
    registrationId: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    gender: row.gender,
    denomination: row.denomination,
    programTitle: row.programs?.title || "YBFI Program",
    programImageUrl: row.programs?.image_url,
    startDate: row.programs?.start_date,
    endDate: row.programs?.end_date,
    location: row.programs?.location,
    participantCode: row.participant_code || "—",
    photoUrl: row.photo_url,
    role: row.role,
    tagStatus: row.tag_status,
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : dismiss())}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif">Your tag has been approved 🎉</DialogTitle>
          <DialogDescription>
            {row.programs?.title ? `${row.programs.title} — ` : ""}download your participant tag below.
          </DialogDescription>
        </DialogHeader>
        <ParticipantTag data={tag} allowUpload={false} allowDownload />
        <Button variant="outline" className="mt-2 w-full" onClick={dismiss}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default TagNotice;
