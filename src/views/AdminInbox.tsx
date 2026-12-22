"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Check, Mail, Phone, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { AdminPage, CountFilters } from "@/components/site/AdminPage";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  /** Missing on messages sent before the inbox existed. */
  handled?: boolean;
  created_at: string;
}

interface Gift {
  id: string;
  donor_name: string;
  donor_email: string;
  donor_phone: string;
  amount: number;
  payment_method: string;
  status: "pending" | "confirmed" | "failed";
  created_at: string;
}

type Filter = "new" | "done" | "gifts" | "checked";

const MESSAGES_KEY = ["admin-contact"];
const GIFTS_KEY = ["admin-gifts"];

const onDay = (date: string) => format(new Date(date), "d MMMM yyyy");
const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;
const reply = (item: ContactMessage) =>
  `mailto:${item.email}?subject=${encodeURIComponent("Your message to YBFI")}&body=${encodeURIComponent(`Hello ${item.name},\n\n`)}`;

const MessageCard = ({ item, saving, onHandled }: { item: ContactMessage; saving: boolean; onHandled: (handled: boolean) => void }) => (
  <>
    <p className="max-w-3xl whitespace-pre-wrap text-xl font-bold leading-snug [overflow-wrap:anywhere] md:text-2xl">{item.message}</p>
    <p className="mt-3 text-muted-foreground [overflow-wrap:anywhere]">
      {item.name} · {item.email} · {onDay(item.created_at)}
    </p>
    <div className="mt-5 flex flex-wrap gap-2">
      <Button asChild>
        <a href={reply(item)}>
          <Mail /> Reply by email
        </a>
      </Button>
      <Button variant="secondary" disabled={saving} onClick={() => onHandled(!item.handled)}>
        {item.handled ? <RotateCcw /> : <Check />} {item.handled ? "Move back to new" : "Mark as done"}
      </Button>
      <RemoveButton path={`contact_submissions/${item.id}`} what="message" queryKey={MESSAGES_KEY} />
    </div>
  </>
);

const GiftCard = ({ gift, saving, onStatus }: { gift: Gift; saving: boolean; onStatus: (status: Gift["status"]) => void }) => (
  <>
    <p className="text-4xl font-black tabular-nums tracking-tight md:text-5xl">{naira(gift.amount)}</p>
    <p className="mt-3 text-lg font-bold [overflow-wrap:anywhere]">{gift.donor_name}</p>
    <p className="text-muted-foreground [overflow-wrap:anywhere]">
      {gift.donor_email} · {gift.payment_method === "ussd" ? "USSD" : gift.payment_method} · {onDay(gift.created_at)}
    </p>
    <a href={`tel:${gift.donor_phone.replace(/[^\d+]/g, "")}`} className="mt-2 inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">
      <Phone className="h-4 w-4" aria-hidden="true" /> {gift.donor_phone}
    </a>
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {gift.status === "pending" ? (
        <>
          <Button disabled={saving} onClick={() => onStatus("confirmed")}>
            <Check /> It reached the bank
          </Button>
          <Button variant="secondary" disabled={saving} onClick={() => onStatus("failed")}>
            <X /> It never came
          </Button>
        </>
      ) : (
        <>
          <span className={gift.status === "confirmed" ? "rounded-full bg-brand px-4 py-2 font-semibold text-white" : "rounded-full bg-flame px-4 py-2 font-semibold text-flame-foreground"}>
            {gift.status === "confirmed" ? "Received" : "Never came"}
          </span>
          <Button variant="secondary" disabled={saving} onClick={() => onStatus("pending")}>
            <RotateCcw /> Check again
          </Button>
        </>
      )}
    </div>
  </>
);

const EMPTY: Record<Filter, string> = {
  new: "No new messages.",
  done: "Nothing is marked as done yet.",
  gifts: "No gifts are waiting to be checked.",
  checked: "No gifts have been checked yet.",
};

const AdminInbox = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>(useSearchParams().get("show") === "gifts" ? "gifts" : "new");
  const messages = useQuery({
    queryKey: MESSAGES_KEY,
    queryFn: () => unwrap(api.get<ContactMessage[]>("contact_submissions")),
    refetchInterval: 60_000,
  });
  const gifts = useQuery({
    queryKey: GIFTS_KEY,
    queryFn: () => unwrap(api.get<Gift[]>("donations")),
    refetchInterval: 60_000,
  });

  const setHandled = useMutation({
    mutationFn: ({ id, handled }: { id: string; handled: boolean }) => unwrap(api.patch(`contact_submissions/${id}`, { handled })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MESSAGES_KEY }),
    onError: (error) => toast.error(error.message),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Gift["status"] }) => unwrap(api.patch(`donations/${id}`, { status })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GIFTS_KEY }),
    onError: (error) => toast.error(error.message),
  });

  const allMessages = messages.data ?? [];
  const allGifts = gifts.data ?? [];
  const lists = {
    new: allMessages.filter((item) => !item.handled),
    done: allMessages.filter((item) => item.handled),
    gifts: allGifts.filter((gift) => gift.status === "pending"),
    checked: allGifts.filter((gift) => gift.status !== "pending"),
  };
  const received = allGifts.reduce((sum, gift) => sum + (gift.status === "confirmed" ? gift.amount : 0), 0);
  const failed = messages.isError || gifts.isError;

  return (
    <AdminPage title="Inbox" intro="Read what people send through Talk to us, and check the gifts they say they sent.">
      {messages.isPending || gifts.isPending ? (
        <p className="py-20 text-lg text-muted-foreground">Loading the inbox...</p>
      ) : failed ? (
        <div className="py-20">
          <p className="text-lg">We could not load the inbox.</p>
          <Button
            className="mt-4"
            onClick={() => {
              messages.refetch();
              gifts.refetch();
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "new", label: "New messages", count: lists.new.length },
              { key: "done", label: "Messages done", count: lists.done.length },
              { key: "gifts", label: "Gifts to check", count: lists.gifts.length },
              { key: "checked", label: "Gifts checked", count: lists.checked.length },
            ]}
          />
          {filter === "gifts" && lists.gifts.length > 0 && (
            <p className="mt-6 max-w-2xl text-lg">People type these amounts themselves. Look for each one in the bank account before you confirm it.</p>
          )}
          {filter === "checked" && received > 0 && <p className="mt-6 text-lg font-bold">{naira(received)} received in all.</p>}
          {lists[filter].length === 0 && <p className="py-16 text-2xl font-bold">{EMPTY[filter]}</p>}
          <ul className="mt-6 space-y-4">
            {filter === "new" || filter === "done"
              ? lists[filter].map((item, index) => (
                  <Rise as="li" key={item.id} index={index} className="rounded-3xl bg-card p-6 sm:p-8">
                    <MessageCard item={item} saving={setHandled.isPending} onHandled={(handled) => setHandled.mutate({ id: item.id, handled })} />
                  </Rise>
                ))
              : lists[filter].map((gift, index) => (
                  <Rise as="li" key={gift.id} index={index} className="rounded-3xl bg-card p-6 sm:p-8">
                    <GiftCard gift={gift} saving={setStatus.isPending} onStatus={(status) => setStatus.mutate({ id: gift.id, status })} />
                  </Rise>
                ))}
          </ul>
        </>
      )}
    </AdminPage>
  );
};

export default AdminInbox;
