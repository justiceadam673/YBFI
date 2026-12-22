"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Megaphone, Pencil, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { AdminPage } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";

interface Announcement {
  id: string;
  title: string;
  content: string;
  created_at: string;
}

const QUERY_KEY = ["admin-announcements"];

const AdminAnnouncements = () => {
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Announcement[]>("announcements")),
    refetchInterval: 20_000,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const showError = (error: Error) => toast.error(error.message);

  /** Fills the form with an announcement to change, or empties it for a new one. */
  const write = (announcement: Announcement | null) => {
    setEditing(announcement);
    setTitle(announcement?.title ?? "");
    setContent(announcement?.content ?? "");
    if (announcement) {
      const field = document.getElementById("announcement-title");
      field?.scrollIntoView({ block: "center" });
      field?.focus({ preventScroll: true });
    }
  };

  const publish = useMutation({
    mutationFn: () => {
      const values = { title: title.trim(), content: content.trim() };
      return unwrap(editing ? api.patch(`announcements/${editing.id}`, values) : api.post("announcements", values));
    },
    onSuccess: () => {
      toast.success(editing ? "Your announcement is changed." : "Your announcement is live.");
      write(null);
      return refresh();
    },
    onError: showError,
  });

  const remove = useMutation({
    mutationFn: (announcement: Announcement) => unwrap(api.remove(`announcements/${announcement.id}`)),
    onSuccess: () => {
      toast.success("Announcement deleted.");
      if (editing?.id === deleting?.id) write(null);
      setDeleting(null);
      return refresh();
    },
    onError: showError,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    publish.mutate();
  };

  return (
    <AdminPage title="Announcements" intro="Write the news that everyone sees on the home page.">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={submit} className="space-y-5 rounded-3xl bg-brand p-6 text-white sm:p-8 lg:sticky lg:top-24">
          <h2 className="text-3xl font-extrabold leading-tight">{editing ? "Edit the announcement" : "Write an announcement"}</h2>
          <div className="space-y-2">
            <Label htmlFor="announcement-title">Title</Label>
            <Input
              id="announcement-title"
              required
              maxLength={200}
              className="text-foreground"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="announcement-content">Message</Label>
            <Textarea
              id="announcement-content"
              required
              rows={6}
              className="text-foreground"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          </div>
          <Button
            type="submit"
            size="lg"
            className="w-full bg-flame text-flame-foreground hover:bg-flame/85"
            disabled={publish.isPending}
          >
            <Megaphone /> {publish.isPending ? "Saving..." : editing ? "Save changes" : "Publish"}
          </Button>
          {editing && (
            <Button type="button" variant="ghost" className="w-full" disabled={publish.isPending} onClick={() => write(null)}>
              Cancel
            </Button>
          )}
        </form>

        <section>
          <h2 className="text-3xl font-extrabold leading-tight">On the site now</h2>
          {isPending ? (
            <p className="py-10 text-lg text-muted-foreground">Loading announcements...</p>
          ) : isError ? (
            <div className="py-10">
              <p className="text-lg">We could not load the announcements.</p>
              <Button className="mt-4" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          ) : data.length === 0 ? (
            <p className="py-10 text-lg text-muted-foreground">Nothing is published yet.</p>
          ) : (
            <ul className="mt-6 space-y-4">
              <AnimatePresence initial={false} mode="popLayout">
                {data.map((announcement) => (
                  <motion.li
                    key={announcement.id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? false : { opacity: 0, y: -40 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-3xl bg-card p-6"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-xl font-bold leading-tight [overflow-wrap:anywhere]">{announcement.title}</h3>
                      <div className="flex shrink-0 gap-2">
                        <Button variant="secondary" size="icon" aria-label={`Edit ${announcement.title}`} onClick={() => write(announcement)}>
                          <Pencil />
                        </Button>
                        <Button variant="secondary" size="icon" aria-label={`Delete ${announcement.title}`} onClick={() => setDeleting(announcement)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{announcement.content}</p>
                    <p className="mt-4 text-sm text-muted-foreground">{format(new Date(announcement.created_at), "d MMMM yyyy")}</p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        destructive
        busy={remove.isPending}
        title={`Delete "${deleting?.title ?? ""}"?`}
        description="It disappears from the home page for everyone. You can't undo this."
        confirmLabel="Delete announcement"
        onConfirm={() => deleting && remove.mutate(deleting)}
        onClose={() => setDeleting(null)}
      />
    </AdminPage>
  );
};

export default AdminAnnouncements;
