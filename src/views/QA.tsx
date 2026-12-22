"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { PageFrame } from "@/components/site/PageFrame";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { coreValues, visionStatement } from "@/lib/vision";

const faqs = [
  {
    question: "What is Young Builders Foundation International?",
    answer: `Young Builders Foundation International is a family of young people growing in the Word of Faith. This is our vision: ${visionStatement.purpose} ${visionStatement.mission} Our core values are ${coreValues.slice(0, -1).map((value) => value.name).join(", ")} and ${coreValues[coreValues.length - 1].name}.`,
  },
  {
    question: "Who can join the foundation?",
    answer: "Our foundation welcomes all young people who are eager to grow in their faith, develop leadership skills, and be part of a positive community. We believe in inclusivity and creating a space where everyone can thrive.",
  },
  {
    question: "What kind of activities does the foundation organize?",
    answer: "We organize a variety of activities including fellowship gatherings, mentorship sessions, leadership workshops, community service projects, spiritual retreats, and educational programs. Each activity is designed to help young people grow holistically.",
  },
  {
    question: "How can I get involved?",
    answer: "Getting involved is easy! You can reach out through our contact form, attend one of our events, or connect with us through our community outreach programs. We're always excited to welcome new members into the Young Builders family.",
  },
  {
    question: "Is there a membership fee?",
    answer: "We believe in making our programs accessible to all young people. While some specific events or programs may have associated costs, general membership and participation in most activities are free. Our goal is to remove barriers and create opportunities for all youth.",
  },
];

interface MyQuestion {
  id: string;
  question: string;
  answer: string | null;
}

const MINE_KEY = ["my-questions"];

const QA = () => {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const [question, setQuestion] = useState("");
  const name = profile?.display_name || user?.email?.split("@")[0] || "";

  const { data: mine = [] } = useQuery({
    queryKey: MINE_KEY,
    queryFn: () => unwrap(api.get<MyQuestion[]>("questions/mine")),
    refetchInterval: 20_000,
  });

  const ask = useMutation({
    mutationFn: () => unwrap(api.post("questions", { name, email: user?.email, question: question.trim() })),
    onSuccess: () => {
      toast.success("Your question is with the team. The answer will show on this page.");
      setQuestion("");
      return queryClient.invalidateQueries({ queryKey: MINE_KEY });
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask.mutate();
  };

  return (
    <PageFrame
      title="Q&A"
      intro="Answers to common questions about Young Builders Foundation."
      colour="bg-sky text-sky-foreground"
      className="grid items-start gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
    >
      <div>
        {mine.length > 0 && (
          <section className="mb-14">
            <h2 className="text-4xl font-black tracking-tight md:text-5xl">Your questions</h2>
            <ul className="mt-6 space-y-4">
              {mine.map((item) => (
                <li key={item.id} className="rounded-3xl bg-card p-6 [overflow-wrap:anywhere]">
                  <h3 className="text-xl font-bold leading-snug">{item.question}</h3>
                  {item.answer ? (
                    <p className="mt-3 whitespace-pre-wrap text-lg">{item.answer}</p>
                  ) : (
                    <p className="mt-3 text-muted-foreground">Waiting for an answer.</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <Accordion type="single" collapsible defaultValue="0">
          {faqs.map((faq, index) => (
            <AccordionItem key={faq.question} value={String(index)} className="border-b-2 border-foreground">
              <AccordionTrigger className="gap-6 py-6 text-left text-2xl font-extrabold leading-tight hover:text-primary hover:no-underline md:text-3xl [&>svg]:h-7 [&>svg]:w-7">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="max-w-2xl pb-8 text-lg leading-relaxed">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <form onSubmit={submit} className="rounded-[2rem] bg-brand p-6 text-white sm:p-8 lg:sticky lg:top-24">
        <h2 className="text-4xl font-black leading-none tracking-tight">Ask your own question</h2>
        <div className="mt-6 flex items-center gap-4">
          <PersonPhoto name={name || "You"} photo={profile?.avatar_url} className="bg-flame text-flame-foreground" />
          <p className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block font-bold">{name}</span>
            <span className="block text-sm">{user?.email}</span>
          </p>
        </div>
        <Textarea
          required
          rows={5}
          aria-label="Your question"
          placeholder="What would you like to know?"
          className="mt-5 text-foreground"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <Button type="submit" size="lg" className="mt-4 w-full bg-flame text-flame-foreground hover:bg-flame/85" disabled={ask.isPending}>
          <Send /> {ask.isPending ? "Sending..." : "Send my question"}
        </Button>
      </form>
    </PageFrame>
  );
};

export default QA;
