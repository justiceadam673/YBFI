"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageFrame } from "@/components/site/PageFrame";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerAccess } from "@/lib/corner";

const inside = [
  "A daily tracker for Bible reading, prayer, confession, books and building wealth",
  "Reading plans for the Bible and for books",
  "The learning manual, made from our teachings",
  "Your wealth record, a book for every day and the library",
];

/** What someone sees instead of Billionaire's Corner until its leaders let them in. */
const JoinCorner = ({ access }: { access: CornerAccess | null }) => {
  const router = useRouter();
  const [note, setNote] = useState("");
  const ask = useMutation({
    mutationFn: () => unwrap(api.post("corner/access", { note })),
    onSuccess: () => {
      toast.success("Your request is sent.");
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask.mutate();
  };

  return (
    <PageFrame
      title="Billionaire's Corner"
      intro="We are raising billionaires for Christ: rich in God, rich in character and rich in dollars."
      colour="bg-ink text-flame"
      className="grid items-start gap-12 lg:grid-cols-2 lg:gap-20"
    >
      <section>
        <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">Only approved billionaires can enter.</h2>
        <p className="mt-6 text-lg">Inside you will find:</p>
        <ul className="mt-4 divide-y border-y text-lg">
          {inside.map((item) => (
            <li key={item} className="py-4">
              {item}
            </li>
          ))}
        </ul>
      </section>

      {access === "asked" ? (
        <section role="status" className="rounded-[2rem] bg-brand p-6 text-white sm:p-10">
          <h2 className="text-3xl font-extrabold">Your request is waiting</h2>
          <p className="mt-4 text-lg">Your YBFI leaders will look at it. We will email you when they approve you.</p>
          <Button className="mt-8 bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => router.refresh()}>
            Check again
          </Button>
        </section>
      ) : (
        <form onSubmit={submit} className="space-y-6 rounded-[2rem] bg-card p-6 sm:p-10">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Ask to join</h2>
          {access === "declined" && <p className="text-lg">Your leaders have not opened the Corner to you for now. You can ask again.</p>}
          <div className="space-y-2">
            <Label htmlFor="join-note">Why do you want to join? (optional)</Label>
            <Textarea id="join-note" rows={5} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
            <p className="text-sm text-muted-foreground">The leaders of the Corner will read this.</p>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={ask.isPending}>
            {ask.isPending ? "Sending..." : "Ask to join"}
          </Button>
        </form>
      )}
    </PageFrame>
  );
};

export default JoinCorner;
