"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { motion } from "motion/react";
import { toast } from "sonner";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { PageHeading } from "@/components/site/PageHeading";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { LIMITS, type Testimony, unwrap } from "@/lib/community";
import { cn } from "@/lib/utils";

const QUERY_KEY = ["testimonies"];
const colours = ["bg-sky text-sky-foreground", "bg-brand text-white", "bg-flame text-flame-foreground"];

const TestimonyPanel = ({ item, index }: { item: Testimony; index: number }) => {
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const amen = useMutation({
    mutationFn: (value: boolean) => unwrap(api.post(`testimonies/${item.id}/amen`, { amen: value })),
    onMutate: (value) => {
      queryClient.setQueryData<Testimony[]>(QUERY_KEY, (current) =>
        current?.map((entry) =>
          entry.id === item.id
            ? { ...entry, amen_by_me: value, amen_count: entry.amen_count + (value ? 1 : -1) }
            : entry
        )
      );
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  return (
    <motion.li
      initial={reducedMotion ? false : { y: 160, rotate: index % 2 ? -4 : 4, opacity: 0 }}
      whileInView={{ y: 0, rotate: 0, opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -5% 0px" }}
      transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
      className={cn("mb-5 break-inside-avoid rounded-3xl p-6 sm:p-9", colours[index % colours.length])}
    >
      <p
        className={cn(
          "whitespace-pre-line font-bold leading-tight tracking-tight [overflow-wrap:anywhere]",
          item.testimony.length < 160 ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl"
        )}
      >
        {item.testimony}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="font-semibold">
          {item.name}
          <span className="block font-normal opacity-85">{format(new Date(item.created_at), "d MMMM yyyy")}</span>
        </p>
        <div className="flex items-center gap-2">
          {item.can_remove && <RemoveButton path={`testimonies/${item.id}`} what="testimony" queryKey={QUERY_KEY} />}
          <motion.button
            type="button"
            aria-pressed={item.amen_by_me}
            disabled={amen.isPending}
            onClick={() => amen.mutate(!item.amen_by_me)}
            whileTap={reducedMotion ? undefined : { scale: 0.85 }}
            className={cn(
              "rounded-full border-2 border-current px-6 py-3 text-lg font-bold",
              item.amen_by_me && "bg-white text-brand"
            )}
          >
            Amen{item.amen_count > 0 && ` ${item.amen_count}`}
          </motion.button>
        </div>
      </div>
    </motion.li>
  );
};

const ShareTestimony = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [testimony, setTestimony] = useState("");

  const submit = useMutation({
    mutationFn: () => unwrap(api.post("testimonies", { testimony })),
    onSuccess: () => {
      toast.success("Your testimony is posted. Thank you for sharing it.");
      setOpen(false);
      setTestimony("");
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-full bg-brand px-8 py-4 text-lg font-bold text-white transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          Share your testimony
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-2xl">Share your testimony</DialogTitle>
          <DialogDescription>It appears with your name, and visitors to the site can read it.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="testimony-text">What has God done for you?</Label>
            <Textarea
              id="testimony-text"
              required
              rows={7}
              maxLength={LIMITS.testimony}
              value={testimony}
              onChange={(event) => setTestimony(event.target.value)}
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={submit.isPending}>
            {submit.isPending ? "Posting..." : "Post testimony"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const Testimonies = () => {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Testimony[]>("testimonies")),
  });

  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <PageHeading
          title="Testimonies"
          intro="What God is doing in the lives of young builders."
          className="bg-flame text-flame-foreground"
        >
          <ShareTestimony />
        </PageHeading>

        <div className="mx-auto max-w-7xl overflow-hidden px-5 py-10 sm:px-8 md:py-14">
          {isPending ? (
            <p className="py-20 text-lg text-muted-foreground">Loading testimonies...</p>
          ) : isError ? (
            <div className="py-20">
              <p className="text-lg">We could not load the testimonies.</p>
              <Button className="mt-4" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          ) : data.length === 0 ? (
            <p className="max-w-lg py-20 text-2xl font-bold leading-snug">
              No testimonies yet. Yours could be the first to build someone's faith.
            </p>
          ) : (
            <ul className="gap-5 md:columns-2">
              {data.map((item, index) => (
                <TestimonyPanel key={item.id} item={item} index={index} />
              ))}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default Testimonies;
