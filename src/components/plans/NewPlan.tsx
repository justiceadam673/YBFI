"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { isLengthAllowed, LengthPicker, type Length } from "@/components/plans/LengthPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bibleBooks } from "@/data/bible";
import { useRefreshPlans } from "@/hooks/useReadingPlans";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { BIBLE_SCOPES, finishDay, planChapters, type BibleScope, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";
import { cn } from "@/lib/utils";

const OWN_BOOK = "own";

interface LibraryBook {
  id: string;
  title: string;
  author: string;
}

export const NewPlan = ({ kind, today, onDone }: { kind: PlanKind; today: string; onDone: () => void }) => {
  const refresh = useRefreshPlans();
  const [scope, setScope] = useState<BibleScope>("whole");
  const [books, setBooks] = useState<string[]>([]);
  const [libraryBook, setLibraryBook] = useState(OWN_BOOK);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [pages, setPages] = useState("");
  const [start, setStart] = useState(today);
  const [length, setLength] = useState<Length>({ count: 1, unit: kind === "bible" ? "years" : "months" });

  const { data: library = [] } = useQuery({
    queryKey: ["books"],
    queryFn: () => unwrap(api.get<LibraryBook[]>("books")),
    enabled: kind === "book",
  });
  const total = kind === "bible" ? planChapters(scope, books).length : Number(pages) || 0;

  const create = useMutation({
    mutationFn: () => {
      const dates = { start_day: start, end_day: finishDay(start, length.count, length.unit) };
      return unwrap(
        api.post<ReadingPlan>(
          "reading_plans",
          kind === "bible" ? { kind, scope, books, ...dates } : { kind, title, author, total, ...dates }
        )
      );
    },
    onSuccess: async (plan) => {
      await refresh();
      toast.success(`Your plan is ready: ${plan.title}.`);
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (total < 1) toast.error("Please choose at least one book of the Bible.");
    else if (start && isLengthAllowed(start, length)) create.mutate();
  };

  const chooseLibraryBook = (id: string) => {
    setLibraryBook(id);
    const book = library.find((item) => item.id === id);
    setTitle(book?.title ?? "");
    setAuthor(book?.author ?? "");
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-6">
      {kind === "bible" ? (
        <>
          <fieldset>
            <legend className="font-bold">What do you want to read?</legend>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {BIBLE_SCOPES.map((item) => (
                <label
                  key={item.key}
                  className={cn(
                    "cursor-pointer rounded-2xl p-4 transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                    scope === item.key ? "bg-brand text-white" : "bg-secondary text-secondary-foreground"
                  )}
                >
                  <input type="radio" name="bible-scope" className="sr-only" checked={scope === item.key} onChange={() => setScope(item.key)} />
                  <span className="block font-bold leading-tight">{item.name}</span>
                  <span className="mt-1 block text-sm">{item.detail}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {scope === "custom" && (
            <fieldset>
              <legend className="font-bold">Books of the Bible</legend>
              <div className="mt-3 flex max-h-72 flex-wrap gap-2 overflow-y-auto rounded-2xl bg-card p-3">
                {bibleBooks.map((book) => {
                  const chosen = books.includes(book.id);
                  return (
                    <label
                      key={book.id}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-ring",
                        chosen ? "bg-flame text-flame-foreground" : "bg-secondary text-secondary-foreground"
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={chosen}
                        onChange={() => setBooks(chosen ? books.filter((id) => id !== book.id) : [...books, book.id])}
                      />
                      {book.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </>
      ) : (
        <>
          {library.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="plan-library">Which book?</Label>
              <Select value={libraryBook} onValueChange={chooseLibraryBook}>
                <SelectTrigger id="plan-library">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OWN_BOOK}>A book of my own</SelectItem>
                  {library.map((book) => (
                    <SelectItem key={book.id} value={book.id}>
                      {book.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {libraryBook === OWN_BOOK && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="plan-title">Title</Label>
                <Input id="plan-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-author">Author (optional)</Label>
                <Input id="plan-author" maxLength={200} value={author} onChange={(event) => setAuthor(event.target.value)} />
              </div>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="plan-pages">Number of pages</Label>
            <Input
              id="plan-pages"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={5000}
              value={pages}
              onChange={(event) => setPages(event.target.value)}
            />
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="plan-start">Start on</Label>
        <Input id="plan-start" type="date" required min={today} value={start} onChange={(event) => setStart(event.target.value)} />
      </div>
      <LengthPicker legend="How long should it take?" start={start || today} left={total} kind={kind} value={length} onChange={setLength} />
      <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>
        {create.isPending ? "Making your plan..." : "Start this plan"}
      </Button>
    </form>
  );
};
