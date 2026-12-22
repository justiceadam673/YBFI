"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CountFilters } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { PageFrame } from "@/components/site/PageFrame";
import { Rise } from "@/components/site/Rise";
import { TagArtwork } from "@/components/TagArtwork";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { VisionForm, type VisionValues } from "@/components/visions/VisionForm";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay } from "@/lib/dates";
import { makeTagArt } from "@/lib/tagArt";
import { cn } from "@/lib/utils";
import { categoryLabel, statusLabel, type Vision } from "@/lib/visions";

type Filter = "all" | "dream" | "vision" | "fulfilled";
type OpenDialog = { kind: "new" } | { kind: "view" | "edit" | "remove"; vision: Vision };

const QUERY_KEY = ["visions-dreams"];

const VisionPicture = ({ vision, className }: { vision: Vision; className?: string }) => (
  <span className={cn("relative block overflow-hidden", className)}>
    {vision.background_image_url ? (
      <img
        src={vision.background_image_url}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 motion-safe:group-hover:scale-105"
      />
    ) : (
      <TagArtwork art={makeTagArt(vision.id)} className="transition-transform duration-1000 motion-safe:group-hover:scale-105" />
    )}
  </span>
);

const VisionsDreams = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Vision[]>("visions_dreams")),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const showError = (error: Error) => toast.error(error.message);

  const save = useMutation({
    mutationFn: ({ vision, values }: { vision?: Vision; values: VisionValues }) =>
      unwrap(vision ? api.patch<Vision>(`visions_dreams/${vision.id}`, values) : api.post<Vision>("visions_dreams", values)),
    onSuccess: (saved, { vision }) => {
      toast.success(vision ? "Your changes are saved." : `Your ${saved.category} is saved.`);
      setDialog(vision ? { kind: "view", vision: { ...vision, ...saved } } : null);
      return refresh();
    },
    onError: showError,
  });

  const remove = useMutation({
    mutationFn: (vision: Vision) => unwrap(api.remove(`visions_dreams/${vision.id}`)),
    onSuccess: () => {
      toast.success("It is deleted.");
      setDialog(null);
      return refresh();
    },
    onError: showError,
  });

  const lists: Record<Filter, Vision[]> = {
    all: data,
    dream: data.filter((vision) => vision.category === "dream"),
    vision: data.filter((vision) => vision.category === "vision"),
    fulfilled: data.filter((vision) => vision.status === "fulfilled"),
  };
  const shown = lists[filter];
  const removing = dialog?.kind === "remove" ? dialog.vision : null;

  return (
    <PageFrame
      title="Visions & Dreams"
      intro="Write down what God shows you, and see it come to pass."
      colour="bg-ink text-white"
      actions={
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => setDialog({ kind: "new" })}>
          <Plus /> Write one down
        </Button>
      }
    >
      {isPending ? (
        <p className="text-lg text-muted-foreground">Loading visions and dreams...</p>
      ) : isError ? (
        <div>
          <p className="text-lg">We could not load the visions and dreams.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show visions and dreams"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "All", count: lists.all.length },
              { key: "dream", label: "Dreams", count: lists.dream.length },
              { key: "vision", label: "Visions", count: lists.vision.length },
              { key: "fulfilled", label: "Fulfilled", count: lists.fulfilled.length },
            ]}
          />
          {shown.length === 0 && (
            <p className="py-16 text-2xl font-bold">{data.length ? "Nothing in this list yet." : "Be the first to write one down."}</p>
          )}
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((vision, index) => (
              <Rise as="li" key={vision.id} index={index}>
                <button
                  type="button"
                  onClick={() => setDialog({ kind: "view", vision })}
                  className="group flex h-full w-full flex-col overflow-hidden rounded-[2rem] bg-card text-left focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  <VisionPicture vision={vision} className="aspect-[4/3] w-full" />
                  <span className="flex flex-1 flex-col p-6">
                    <span className="font-semibold">
                      {categoryLabel(vision)} · {statusLabel(vision.status)}
                    </span>
                    <span className="mt-2 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{vision.title}</span>
                    <span className="mt-3 line-clamp-3 text-muted-foreground [overflow-wrap:anywhere]">{vision.description}</span>
                    <span className="mt-auto pt-5 text-sm">
                      {vision.dreamer_name}, {formatDay(vision.date_received)}
                    </span>
                  </span>
                </button>
              </Rise>
            ))}
          </ul>
        </>
      )}

      <Dialog open={dialog !== null && dialog.kind !== "remove"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-2xl">
          {dialog?.kind === "new" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Write it down</DialogTitle>
                <DialogDescription>Every member can read what you save here.</DialogDescription>
              </DialogHeader>
              <VisionForm saving={save.isPending} onSave={(values) => save.mutate({ values })} />
            </>
          )}
          {dialog?.kind === "edit" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">Edit {dialog.vision.title}</DialogTitle>
                <DialogDescription>Every member can read what you save here.</DialogDescription>
              </DialogHeader>
              <VisionForm vision={dialog.vision} saving={save.isPending} onSave={(values) => save.mutate({ vision: dialog.vision, values })} />
            </>
          )}
          {dialog?.kind === "view" && (
            <>
              <VisionPicture vision={dialog.vision} className="aspect-video w-full rounded-2xl" />
              <DialogHeader>
                <DialogTitle className="pr-0 text-3xl font-black [overflow-wrap:anywhere] sm:text-4xl">{dialog.vision.title}</DialogTitle>
                <DialogDescription className="text-base">
                  {categoryLabel(dialog.vision)} · {statusLabel(dialog.vision.status)} · {dialog.vision.dreamer_name}, {formatDay(dialog.vision.date_received)}
                </DialogDescription>
              </DialogHeader>
              {dialog.vision.audio_url && <audio controls loop autoPlay src={dialog.vision.audio_url} aria-label="Music" className="w-full" />}
              <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{dialog.vision.description}</p>
              {dialog.vision.scripture_reference && (
                <p className="text-xl font-extrabold text-primary [overflow-wrap:anywhere]">{dialog.vision.scripture_reference}</p>
              )}
              {dialog.vision.reflection_notes && (
                <div className="rounded-2xl bg-sky p-5 text-sky-foreground [overflow-wrap:anywhere]">
                  <h3 className="font-bold">What God is showing in it</h3>
                  <p className="mt-2 whitespace-pre-wrap">{dialog.vision.reflection_notes}</p>
                </div>
              )}
              {dialog.vision.can_edit && (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setDialog({ kind: "edit", vision: dialog.vision })}>
                    <Pencil /> Edit
                  </Button>
                  <Button variant="secondary" onClick={() => setDialog({ kind: "remove", vision: dialog.vision })}>
                    <Trash2 /> Delete
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={remove.isPending}
        title={`Delete "${removing?.title ?? ""}"?`}
        description="You can't undo this."
        confirmLabel="Delete"
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setDialog(null)}
      />
    </PageFrame>
  );
};

export default VisionsDreams;
