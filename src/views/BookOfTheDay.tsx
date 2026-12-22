"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { SHELVES, suggestedBooks, type Shelf, type SuggestedBook } from "@/data/suggestedBooks";
import { itemOfDay } from "@/lib/daily";

const shelfName = (key: Shelf) => SHELVES.find((shelf) => shelf.key === key)!.name;

const findUrl = (book: SuggestedBook) =>
  book.gutenberg
    ? `https://www.gutenberg.org/ebooks/${book.gutenberg}`
    : `https://www.google.com/search?tbm=bks&q=${encodeURIComponent(`${book.title} ${book.author}`)}`;

const planUrl = (book: SuggestedBook) => `/billionaires-corner/reading?book=${book.id}`;

const BookOfTheDay = ({ day }: { day: string }) => {
  const [shelf, setShelf] = useState<Shelf>("faith");
  const book = itemOfDay(suggestedBooks, day);
  const pill = "inline-flex min-h-14 items-center gap-2 rounded-full px-8 text-lg font-bold transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current";

  return (
    <CornerFrame title="Book of the day" intro="A new book every day for your faith, your health, your mind and your money.">
      <article className="rounded-[2rem] bg-flame p-6 text-flame-foreground sm:p-12">
        <p className="text-xl font-bold">{shelfName(book.shelf)}</p>
        <h2 className="mt-4 text-[clamp(2.5rem,8vw,7rem)] font-extrabold leading-[0.98] tracking-tight [font-stretch:115%] [overflow-wrap:anywhere]">{book.title}</h2>
        <p className="mt-4 text-xl font-bold sm:text-2xl">{book.author}</p>
        <p className="mt-6 max-w-2xl text-xl leading-relaxed">{book.why}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <TransitionLink href={planUrl(book)} label="Reading plans" className={`${pill} bg-brand text-white`}>
            Make a plan to read it
          </TransitionLink>
          <a href={findUrl(book)} target="_blank" rel="noopener noreferrer" className={`${pill} border-2 border-current`}>
            {book.gutenberg ? "Read it free" : "Find the book"} <ArrowUpRight className="h-5 w-5" />
          </a>
        </div>
      </article>

      <section className="mt-16" aria-labelledby="all-books">
        <h2 id="all-books" className="text-3xl font-extrabold sm:text-4xl">
          All {suggestedBooks.length} books
        </h2>
        <div role="group" aria-label="Subject" className="mt-6 flex flex-wrap gap-2">
          {SHELVES.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={shelf === item.key}
              onClick={() => setShelf(item.key)}
              className="min-h-11 rounded-full bg-secondary px-5 font-semibold text-secondary-foreground transition-colors duration-300 aria-pressed:bg-brand aria-pressed:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {item.name}
            </button>
          ))}
        </div>
        <ul className="mt-8 divide-y border-y">
          {suggestedBooks
            .filter((item) => item.shelf === shelf)
            .map((item) => (
              <li key={item.id} className="grid gap-3 py-6 md:grid-cols-[1fr_auto] md:items-center md:gap-10">
                <div className="min-w-0">
                  <h3 className="text-2xl font-extrabold leading-tight">{item.title}</h3>
                  <p className="mt-1 font-semibold">{item.author}</p>
                  <p className="mt-1 text-lg text-muted-foreground">{item.why}</p>
                </div>
                <div className="flex gap-6 font-bold text-primary">
                  <TransitionLink href={planUrl(item)} label="Reading plans" className="py-2 underline underline-offset-4">
                    Make a plan
                  </TransitionLink>
                  <a href={findUrl(item)} target="_blank" rel="noopener noreferrer" className="py-2 underline underline-offset-4">
                    {item.gutenberg ? "Read it free" : "Find it"}
                  </a>
                </div>
              </li>
            ))}
        </ul>
      </section>
    </CornerFrame>
  );
};

export default BookOfTheDay;
