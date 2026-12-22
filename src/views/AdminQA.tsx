"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Pencil, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { AdminPage, CountFilters } from "@/components/site/AdminPage";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";

interface Question {
  id: string;
  name: string;
  email: string;
  question: string;
  answer: string | null;
  created_at: string;
  answered_at: string | null;
}

type Filter = "waiting" | "answered";

const QUERY_KEY = ["admin-questions"];

interface AnswerFormProps {
  question: Question;
  saving: boolean;
  onSave: (answer: string) => void;
  onCancel: () => void;
}

const AnswerForm = ({ question, saving, onSave, onCancel }: AnswerFormProps) => {
  const [answer, setAnswer] = useState(question.answer ?? "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(answer.trim());
  };
  return (
    <form onSubmit={submit} className="mt-5 space-y-3">
      <Textarea
        autoFocus
        rows={6}
        aria-label={`Answer to ${question.name}`}
        placeholder="Write your answer. The person who asked gets it by email."
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={saving || !answer.trim()}>
          <Send /> {saving ? "Saving..." : question.answer ? "Save changes" : "Send answer"}
        </Button>
        <Button type="button" variant="ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
};

const AdminQA = () => {
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const [filter, setFilter] = useState<Filter>("waiting");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Question[]>("questions")),
    refetchInterval: 20_000,
  });

  const save = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) => unwrap(api.patch(`questions/${id}`, { answer })),
    onSuccess: () => {
      toast.success("Your answer is sent.");
      setOpenId(null);
      return queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(error.message),
  });

  const waiting = data.filter((question) => !question.answer);
  const answered = data
    .filter((question) => question.answer)
    .sort((a, b) => (b.answered_at ?? "").localeCompare(a.answered_at ?? ""));
  const shown = filter === "waiting" ? waiting : answered;

  return (
    <AdminPage title="Questions" intro="Answer what people are asking. Each person gets your answer by email and sees it on their own Q&A page.">
      {isPending ? (
        <p className="py-20 text-lg text-muted-foreground">Loading questions...</p>
      ) : isError ? (
        <div className="py-20">
          <p className="text-lg">We could not load the questions.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show questions"
            value={filter}
            onChange={(next) => {
              setFilter(next);
              setOpenId(null);
            }}
            items={[
              { key: "waiting", label: "Waiting for an answer", count: waiting.length },
              { key: "answered", label: "Answered", count: answered.length },
            ]}
          />
          {shown.length === 0 && (
            <p className="py-16 text-2xl font-bold">
              {filter === "waiting" ? "Every question has an answer." : "No answers yet."}
            </p>
          )}
          <ul className="mt-6 space-y-4 overflow-x-clip">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((question) => (
                <motion.li
                  key={question.id}
                  layout={reducedMotion ? false : "position"}
                  initial={reducedMotion ? false : { opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 120 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-3xl bg-card p-6 sm:p-8"
                >
                  <h3 className="max-w-3xl text-2xl font-bold leading-tight [overflow-wrap:anywhere] md:text-3xl">{question.question}</h3>
                  <p className="mt-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {question.name} · {question.email} · {format(new Date(question.created_at), "d MMM yyyy")}
                  </p>
                  {openId === question.id ? (
                    <AnswerForm
                      question={question}
                      saving={save.isPending}
                      onSave={(answer) => save.mutate({ id: question.id, answer })}
                      onCancel={() => setOpenId(null)}
                    />
                  ) : (
                    <>
                      {question.answer && (
                        <p className="mt-5 max-w-3xl whitespace-pre-wrap text-lg [overflow-wrap:anywhere]">{question.answer}</p>
                      )}
                      <Button
                        className="mt-5"
                        variant={question.answer ? "secondary" : "default"}
                        onClick={() => setOpenId(question.id)}
                      >
                        {question.answer ? <Pencil /> : <Send />}
                        {question.answer ? "Edit answer" : "Answer"}
                      </Button>
                    </>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </AdminPage>
  );
};

export default AdminQA;
