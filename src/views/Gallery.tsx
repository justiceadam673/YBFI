"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { PageFrame } from "@/components/site/PageFrame";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { api, uploadFile } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { jpegName, toJpeg } from "@/lib/images";
import { cn } from "@/lib/utils";

interface Picture {
  /** Set on pictures an admin added. The built-in ones have none. */
  id?: string;
  src: string;
  title: string | null;
}

const QUERY_KEY = ["gallery"];

const builtIn: Picture[] = [
  { src: "/images/gallery/youth-outdoor-1.jpg", title: "Community gathering" },
  { src: "/images/gallery/youth-outdoor-2.jpg", title: "Unity and joy" },
  { src: "/images/gallery/youth-outdoor-3.jpg", title: "Growing together" },
  { src: "/images/gallery/youth-indoor-1.jpg", title: "Fellowship time" },
  { src: "/images/gallery/speaker.jpg", title: "Inspiring messages" },
  { src: "/images/gallery/mentoring.jpg", title: "Personal mentorship" },
  { src: "/images/gallery/prayer.jpg", title: "Faith and prayer" },
];

const Gallery = () => {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const { data = [] } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<{ id: string; image_url: string; title: string | null }[]>("gallery_images")),
  });
  const pictures: Picture[] = [...data.map((item) => ({ id: item.id, src: item.image_url, title: item.title })), ...builtIn];

  const upload = useMutation({
    mutationFn: async (picture: File) => {
      const image_url = await unwrap(uploadFile(await toJpeg(picture), "gallery", { name: jpegName(picture) }));
      return unwrap(api.post("gallery_images", { image_url, title: title.trim() || null }));
    },
    onSuccess: () => {
      toast.success("The picture is in the gallery.");
      setTitle("");
      setFile(null);
      setAdding(false);
      return queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (file) upload.mutate(file);
  };

  const move = (step: number) =>
    setOpenIndex((current) => (current === null ? null : (current + step + pictures.length) % pictures.length));
  const open = openIndex === null ? null : pictures[openIndex];

  return (
    <PageFrame
      title="Gallery"
      intro="Moments of growth and fellowship."
      colour="bg-flame text-flame-foreground"
      actions={
        isAdmin && (
          <Button size="lg" onClick={() => setAdding(true)}>
            <ImagePlus /> Add a picture
          </Button>
        )
      }
      className="max-w-none px-3 py-3 sm:px-4 md:py-4"
    >
      <ul className="grid auto-rows-[44vw] grid-cols-2 gap-3 sm:gap-4 md:auto-rows-[24vw] md:grid-cols-4">
        {pictures.map((picture, index) => (
          // Every eight pictures fill a block with no gaps: one large, one wide, the rest square.
          <Rise
            as="li"
            key={picture.src}
            index={index}
            className={cn(index % 8 === 0 && "col-span-2 row-span-2", index % 8 === 5 && "col-span-2")}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              className="group relative h-full w-full overflow-hidden rounded-3xl focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <img
                src={picture.src}
                alt={picture.title ?? "A moment at YBFI"}
                loading={index > 4 ? "lazy" : undefined}
                className="h-full w-full object-cover transition-transform duration-1000 motion-safe:group-hover:scale-110"
              />
              {picture.title && (
                <span className="absolute bottom-3 left-3 hidden max-w-[calc(100%-1.5rem)] translate-y-16 truncate rounded-full bg-flame px-4 py-2 font-bold text-flame-foreground transition-transform duration-500 group-hover:translate-y-0 group-focus-visible:translate-y-0 md:block">
                  {picture.title}
                </span>
              )}
            </button>
          </Rise>
        ))}
      </ul>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpenIndex(null)}>
        <DialogContent
          className="max-w-5xl p-3 sm:p-4"
          aria-describedby={undefined}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") move(-1);
            if (event.key === "ArrowRight") move(1);
          }}
        >
          {open && (
            <>
              <img src={open.src} alt={open.title ?? "A moment at YBFI"} className="max-h-[74svh] w-full rounded-2xl bg-card object-contain" />
              <div className="flex items-center justify-between gap-4 px-2 pb-1">
                <DialogTitle className="min-w-0 pr-0 text-xl [overflow-wrap:anywhere]">{open.title ?? "A moment at YBFI"}</DialogTitle>
                <div className="flex shrink-0 gap-2">
                  {isAdmin && open.id && (
                    <RemoveButton path={`gallery_images/${open.id}`} what="picture" queryKey={QUERY_KEY} onRemoved={() => setOpenIndex(null)} />
                  )}
                  <Button variant="secondary" size="icon" aria-label="Previous picture" onClick={() => move(-1)}>
                    <ChevronLeft />
                  </Button>
                  <Button variant="secondary" size="icon" aria-label="Next picture" onClick={() => move(1)}>
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-3xl">Add a picture</DialogTitle>
            <DialogDescription>Every member will see it.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="gallery-file">Picture</Label>
              <Input id="gallery-file" type="file" required accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gallery-title">Title (optional)</Label>
              <Input id="gallery-title" value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={upload.isPending}>
              {upload.isPending ? "Uploading..." : "Add to the gallery"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
};

export default Gallery;
