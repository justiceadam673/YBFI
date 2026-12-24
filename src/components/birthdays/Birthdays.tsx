"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Celebration } from "@/components/birthdays/Celebration";
import { dateOf, firstNameOf, PrayButton, QUERY_KEY, WishForm } from "@/components/birthdays/parts";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Birthday } from "@/lib/birthdays";
import { unwrap } from "@/lib/community";

const FIRST_WISHES = 4;

const titleOf = (item: Birthday) => {
  if (item.is_mine) return item.days_ago === 0 ? `Happy birthday, ${firstNameOf(item.name)}` : "Your birthday wishes";
  return item.days_ago === 0 ? `Today is ${item.name}'s birthday` : `${item.name}'s birthday was on ${dateOf(item)}`;
};

const BirthdayRow = ({ item }: { item: Birthday }) => {
  const [writing, setWriting] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Newest first, so what was just written is in view.
  const wishes = [...item.wishes].reverse();
  const shown = showAll ? wishes : wishes.slice(0, FIRST_WISHES);

  return (
    <Rise as="li" className="grid gap-6 rounded-[2rem] bg-background p-6 text-foreground sm:p-9 md:grid-cols-[auto_1fr] md:gap-9">
      <PersonPhoto name={item.name} photo={item.photo} className="h-28 w-28 rounded-[1.75rem] text-4xl md:h-40 md:w-40 md:text-6xl" />
      <div className="min-w-0">
        <h3 className="text-3xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{titleOf(item)}</h3>

        <div className="mt-5">
          {item.is_mine ? (
            <p className="text-lg">
              {item.prayer_count > 0 && `${item.prayer_count} ${item.prayer_count === 1 ? "person" : "people"} prayed for you. `}
              {item.wishes.length === 0 && "The wishes people send you will show here."}
            </p>
          ) : (
            <PrayButton item={item} />
          )}
        </div>

        {shown.length > 0 && (
          <ul className="mt-7 space-y-5">
            {shown.map((wish) => (
              <li key={wish.id} className="flex items-start gap-3">
                <PersonPhoto name={wish.name} photo={wish.photo} className="h-11 w-11 rounded-full text-sm" />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p className="font-bold">{wish.name}</p>
                  <p className="whitespace-pre-line text-lg leading-snug">{wish.text}</p>
                </div>
                {wish.can_remove && <RemoveButton path={`birthdays/${item.id}/wishes/${wish.id}`} what="wish" queryKey={QUERY_KEY} className="-my-1 shrink-0" />}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {!writing && (
            <Button variant={item.is_mine ? "secondary" : "default"} onClick={() => setWriting(true)}>
              {item.is_mine ? "Say thank you" : "Send a wish"}
            </Button>
          )}
          {wishes.length > FIRST_WISHES && (
            <Button variant="outline" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `See all ${wishes.length} wishes`}
            </Button>
          )}
        </div>
        {writing && (
          <div className="mt-6 max-w-2xl">
            <WishForm
              item={item}
              onSent={() => {
                setWriting(false);
                toast.success(item.is_mine ? "Your thank you is posted." : "Your wish is sent.");
              }}
            />
          </div>
        )}
      </div>
    </Rise>
  );
};

/** The birthdays on the home page, and the celebration that opens once for each new one. */
export const Birthdays = ({ userId, initial }: { userId: string; initial: Birthday[] }) => {
  const queryClient = useQueryClient();
  // The reader is part of the key, because two people can sign in on one phone.
  const queryKey = [...QUERY_KEY, userId];
  const { data } = useQuery({ queryKey, queryFn: () => unwrap(api.get<Birthday[]>("birthdays")), initialData: initial });
  const unseen = data.filter((item) => !item.seen);

  const close = async (id: string) => {
    // An answer still on its way would open the same celebration again.
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData<Birthday[]>(queryKey, (items) => items?.map((item) => (item.id === id ? { ...item, seen: true } : item)));
    await api.post(`birthdays/${id}/seen`);
  };

  return (
    <>
      <AnimatePresence mode="wait">
        {unseen[0] && <Celebration key={unseen[0].id} item={unseen[0]} hasNext={unseen.length > 1} onClose={() => close(unseen[0].id)} />}
      </AnimatePresence>
      {data.length > 0 && (
        <section className="bg-flame text-flame-foreground" aria-labelledby="birthdays-heading">
          <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-16">
            <h2 id="birthdays-heading" className="text-2xl font-bold">Birthdays</h2>
            <ul className="mt-6 space-y-5">
              {data.map((item) => (
                <BirthdayRow key={item.id} item={item} />
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
};
