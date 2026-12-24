"use client";

import { type FormEvent, useState } from "react";
import dynamic from "next/dynamic";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { BookOpen, BookPlus, ChevronLeft, ChevronRight, Download, Pencil, Star } from "lucide-react";
import { toast } from "sonner";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { api, uploadFile } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { cn } from "@/lib/utils";

const PdfPage = dynamic(() => import("@/components/PdfPage"), { ssr: false });

interface Book {
  id: string;
  title: string;
  author: string;
  cover_image_url: string;
  file_url: string;
}

interface Review {
  id: string;
  user_name: string;
  review: string;
  rating: number | null;
  created_at: string;
  can_remove: boolean;
}

const BOOKS_KEY = ["books"];
const STARS = [1, 2, 3, 4, 5];

/** Adds a book, or changes `book`. */
const BookForm = ({ book, onDone }: { book?: Book; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [cover, setCover] = useState<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);

  const upload = useMutation({
    mutationFn: async () => {
      if (!book && (!cover || !file)) throw new Error("Please choose the cover and the PDF.");
      const cover_image_url = cover ? await unwrap(uploadFile(cover, "book-cover")) : book?.cover_image_url;
      const file_url = file ? await unwrap(uploadFile(file, "book-file", { onProgress: setProgress })) : book?.file_url;
      const values = { title: title.trim(), author: author.trim(), cover_image_url, file_url };
      return unwrap(book ? api.patch(`books/${book.id}`, values) : api.post("books", values));
    },
    onSuccess: () => {
      toast.success(book ? "The book is changed." : "The book is in the library.");
      queryClient.invalidateQueries({ queryKey: BOOKS_KEY });
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    upload.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="book-title">Title</Label>
        <Input id="book-title" required value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="book-author">Author</Label>
        <Input id="book-author" required value={author} onChange={(event) => setAuthor(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="book-cover">{book ? "New cover (optional)" : "Cover picture"}</Label>
        <Input id="book-cover" type="file" required={!book} accept="image/jpeg,image/png,image/webp" onChange={(event) => setCover(event.target.files?.[0] ?? null)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="book-file">{book ? "New PDF (optional)" : "Book (PDF)"}</Label>
        <Input id="book-file" type="file" required={!book} accept=".pdf,application/pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={upload.isPending}>
        {upload.isPending ? (file ? `Uploading... ${progress}%` : "Saving...") : book ? "Save changes" : "Add to the library"}
      </Button>
    </form>
  );
};

const Reader = ({ book }: { book: Book }) => {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState<number | null>(null);
  return (
    <>
      <div className="min-h-0 overflow-auto rounded-2xl bg-card">
        <PdfPage file={book.file_url} page={page} onPages={setPages} />
      </div>
      {pages && (
        <div className="flex items-center justify-between gap-4">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft /> Back
          </Button>
          <p className="font-semibold tabular-nums">
            {page} of {pages}
          </p>
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
};

const Rating = ({ value }: { value: number }) => (
  <span role="img" aria-label={`${value} out of 5 stars`} className="flex gap-0.5">
    {STARS.map((star) => (
      <Star key={star} className={cn("h-4 w-4", star <= value ? "fill-flame text-flame" : "text-muted-foreground")} />
    ))}
  </span>
);

const Reviews = ({ book }: { book: Book }) => {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [rating, setRating] = useState(5);
  const queryKey = ["book-reviews", book.id];
  const { data = [], isPending } = useQuery({
    queryKey,
    queryFn: () => unwrap(api.get<Review[]>(`book_reviews?book_id=${book.id}`)),
  });
  const send = useMutation({
    mutationFn: () => unwrap(api.post("book_reviews", { book_id: book.id, review: text.trim(), rating })),
    onSuccess: () => {
      toast.success("Thank you for your review.");
      setText("");
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate();
  };

  return (
    <div className="min-w-0 space-y-6">
      <form onSubmit={submit} className="space-y-4 rounded-3xl bg-card p-5">
        <fieldset>
          <legend className="font-bold">Your rating</legend>
          <div className="mt-2 flex">
            {STARS.map((star) => (
              <label key={star} className="cursor-pointer rounded-full p-1 focus-within:ring-2 focus-within:ring-ring">
                <input type="radio" name="book-rating" className="sr-only" checked={rating === star} onChange={() => setRating(star)} />
                <span className="sr-only">{star === 1 ? "1 star" : `${star} stars`}</span>
                <Star
                  aria-hidden="true"
                  className={cn("h-9 w-9 transition-colors", star <= rating ? "fill-flame text-flame" : "text-muted-foreground")}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Textarea
          required
          rows={3}
          aria-label="Your review"
          placeholder="What did you get from this book?"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? "Sending..." : "Send my review"}
        </Button>
      </form>
      {!isPending && data.length === 0 && <p className="text-muted-foreground">Nobody has reviewed this book yet.</p>}
      <ul className="space-y-6">
        {data.map((review) => (
          <li key={review.id} className="flex gap-4">
            <PersonPhoto name={review.user_name} />
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p className="font-bold">
                {review.user_name} <span className="font-normal text-muted-foreground">{format(new Date(review.created_at), "d MMM yyyy")}</span>
              </p>
              <Rating value={review.rating ?? 0} />
              <p className="mt-1 whitespace-pre-wrap">{review.review}</p>
            </div>
            {review.can_remove && <RemoveButton path={`book_reviews/${review.id}`} what="review" queryKey={queryKey} className="shrink-0" />}
          </li>
        ))}
      </ul>
    </div>
  );
};

type OpenDialog = { kind: "add" } | { kind: "read" | "reviews" | "edit"; book: Book };

const Books = () => {
  const { isAdmin } = useAuth();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: BOOKS_KEY,
    queryFn: () => unwrap(api.get<Book[]>("books")),
  });

  return (
    <CornerFrame
      title="Library"
      intro="Read and download books that build your faith."
      actions={
        isAdmin && (
          <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame" onClick={() => setDialog({ kind: "add" })}>
            <BookPlus /> Add a book
          </Button>
        )
      }
    >
      {isPending ? (
        <p className="text-lg text-muted-foreground">Loading books...</p>
      ) : isError ? (
        <div>
          <p className="text-lg">We could not load the books.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : data.length === 0 ? (
        <p className="text-2xl font-bold">The first book is on its way.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
          {data.map((book, index) => (
            <Rise as="li" key={book.id} index={index} className="flex flex-col">
              <button
                type="button"
                aria-label={`Read ${book.title}`}
                onClick={() => setDialog({ kind: "read", book })}
                className="block rounded-2xl transition-transform duration-500 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary motion-safe:hover:-translate-y-3 motion-safe:hover:-rotate-2"
              >
                <img src={book.cover_image_url} alt="" loading={index > 3 ? "lazy" : undefined} className="aspect-[2/3] w-full rounded-2xl object-cover" />
              </button>
              <h2 className="mt-5 text-lg font-extrabold leading-tight [overflow-wrap:anywhere] md:text-xl">{book.title}</h2>
              <p className="mb-4 mt-1 text-muted-foreground [overflow-wrap:anywhere]">{book.author}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button className="flex-1" onClick={() => setDialog({ kind: "read", book })}>
                  <BookOpen /> Read
                </Button>
                <Button asChild variant="secondary" size="icon">
                  <a href={book.file_url} download={`${book.title}.pdf`} aria-label={`Download ${book.title}`}>
                    <Download />
                  </a>
                </Button>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <Button variant="link" className="px-0" onClick={() => setDialog({ kind: "reviews", book })}>
                  Reviews
                </Button>
                {isAdmin && (
                  <Button variant="ghost" size="icon" aria-label={`Edit ${book.title}`} onClick={() => setDialog({ kind: "edit", book })}>
                    <Pencil />
                  </Button>
                )}
              </div>
            </Rise>
          ))}
        </ul>
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className={dialog?.kind === "read" ? "h-[92svh] max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] p-4 sm:p-6" : "max-w-2xl"}>
          {dialog?.kind === "add" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Add a book</DialogTitle>
                <DialogDescription>Every billionaire can read and download it.</DialogDescription>
              </DialogHeader>
              <BookForm onDone={() => setDialog(null)} />
            </>
          )}
          {dialog?.kind === "edit" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Edit the book</DialogTitle>
                <DialogDescription>Leave the files empty to keep the ones it has.</DialogDescription>
              </DialogHeader>
              <BookForm book={dialog.book} onDone={() => setDialog(null)} />
              <RemoveButton
                path={`books/${dialog.book.id}`}
                what="book"
                label="Delete this book"
                description="The PDF, the cover and all reviews go too. You can't undo this."
                queryKey={BOOKS_KEY}
                onRemoved={() => setDialog(null)}
              />
            </>
          )}
          {dialog?.kind === "read" && (
            <>
              <DialogHeader>
                <DialogTitle className="[overflow-wrap:anywhere]">{dialog.book.title}</DialogTitle>
                <DialogDescription>{dialog.book.author}</DialogDescription>
              </DialogHeader>
              <Reader book={dialog.book} />
            </>
          )}
          {dialog?.kind === "reviews" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">{dialog.book.title}</DialogTitle>
                <DialogDescription>What billionaires say about this book.</DialogDescription>
              </DialogHeader>
              <Reviews book={dialog.book} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </CornerFrame>
  );
};

export default Books;
