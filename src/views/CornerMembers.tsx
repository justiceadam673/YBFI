"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Search, UserPlus, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Challenges } from "@/components/corner/Challenges";
import { DecideDay } from "@/components/corner/DecideDay";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { WriteMessage } from "@/components/corner/WriteMessage";
import { Seasons } from "@/components/corner/Seasons";
import { CountFilters } from "@/components/site/AdminPage";
import { Flame } from "@/components/site/Flame";
import { TransitionLink } from "@/components/site/PageTransition";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCornerAccess } from "@/hooks/useCornerAccess";
import { useToday } from "@/hooks/useToday";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { CornerMember, CornerOverview, CornerPerson, CornerRequest, CornerRole } from "@/lib/corner";
import { formatDay } from "@/lib/dates";
import { rankAt } from "@/lib/habits";

const OVERVIEW_KEY = ["corner-members"];

type Filter = "all" | "full" | "behind" | "unsigned";

const matches = (words: string, ...values: (string | null | undefined)[]) => !words || values.some((value) => value?.toLowerCase().includes(words));

const SearchBox = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <div className="relative">
    <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    <Input type="search" aria-label={label} placeholder={label} className="pl-12" value={value} onChange={(event) => onChange(event.target.value)} />
  </div>
);

const MemberCard = ({ member }: { member: CornerMember }) => {
  const today = member.week[member.week.length - 1];
  return (
    <TransitionLink
      href={`/billionaires-corner/members/${member.id}`}
      label={member.name}
      className="group flex h-full flex-col gap-5 rounded-3xl bg-card p-5 transition-colors duration-300 hover:bg-secondary focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6"
    >
      <span className="flex items-center gap-4">
        <PersonPhoto name={member.name} photo={member.photo} className="h-16 w-16 text-xl" />
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-bold leading-tight [overflow-wrap:anywhere]">{member.name}</span>
          <span className="mt-1 block text-muted-foreground">
            {rankAt(member.full_days).rank.name}, {member.full_days} full {member.full_days === 1 ? "day" : "days"} in a row
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
      </span>
      <span className="flex items-end justify-between gap-4">
        <span className="flex gap-1.5" aria-hidden="true">
          {member.week.map((share, index) => (
            <Flame key={index} fill={share} className="h-10 text-primary" />
          ))}
        </span>
        <span className="text-right">
          <span className="block text-3xl font-extrabold leading-none tabular-nums">{Math.round(today * 100)}%</span>
          <span className="text-sm text-muted-foreground">of today</span>
        </span>
      </span>
      {(member.plans.length > 0 || member.owes_reason || member.waiting || !member.signed) && (
        <span className="block space-y-1 text-sm">
          {member.plans.map((plan) => (
            <span key={plan.title} className="block [overflow-wrap:anywhere]">
              {plan.title}: {plan.percent}%
            </span>
          ))}
          {!member.signed && <span className="block font-bold">Has not signed for this year</span>}
          {member.waiting && <span className="block font-bold">Waiting for the super admin to read their reason</span>}
          {member.owes_reason && <span className="block font-bold">Missed yesterday and has not said why</span>}
        </span>
      )}
    </TransitionLink>
  );
};

/** Everyone with an account, except those already there. */
const PickPerson = ({ leaveOut, busy, onPick }: { leaveOut: CornerPerson[]; busy: boolean; onPick: (id: string) => void }) => {
  const [search, setSearch] = useState("");
  const { data, isError } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => unwrap(api.get<{ id: string; display_name: string | null; email?: string | null; avatar_url: string | null }[]>("users")),
  });
  if (isError) return <p>We could not load the list. Close this and try again.</p>;
  if (!data) return <p className="text-muted-foreground">Loading...</p>;
  const found = data.filter((person) => !leaveOut.some((other) => other.id === person.id) && matches(search.trim().toLowerCase(), person.display_name, person.email));
  return (
    <div className="min-w-0 space-y-4">
      <SearchBox label="Search by name or email" value={search} onChange={setSearch} />
      {found.length === 0 && <p className="py-4 text-lg">Nobody matches your search.</p>}
      <ul className="max-h-[50svh] divide-y overflow-y-auto border-y">
        {found.map((person) => (
          <li key={person.id} className="flex items-center gap-3 py-3">
            <PersonPhoto name={person.display_name || "?"} photo={person.avatar_url} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold [overflow-wrap:anywhere]">{person.display_name || "No name yet"}</span>
              <span className="block truncate text-sm text-muted-foreground">{person.email || "No email yet"}</span>
            </span>
            <Button size="sm" disabled={busy} aria-label={`Add ${person.display_name || person.email}`} onClick={() => onPick(person.id)}>
              Add
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** The people the super admin chose to follow the members. */
const Admins = ({ admins }: { admins: CornerPerson[] }) => {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const setAdmin = useMutation({
    mutationFn: ({ id, admin }: { id: string; admin: boolean }) => unwrap(api.put(`corner/admins/${id}`, { admin })),
    onSuccess: async (_, { admin }) => {
      await queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY });
      setAdding(false);
      toast.success(admin ? "They can now follow the billionaires." : "They can no longer follow the billionaires.");
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <section aria-labelledby="corner-admins" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="corner-admins" className="text-3xl font-extrabold sm:text-4xl">
            Admins of the Corner
          </h2>
          <p className="mt-2 max-w-2xl text-lg text-muted-foreground">They see and correct every billionaire's habits, reading plans and money. They don't see reasons or notes, only you decide on missed days, and they can't correct their own record. They can also send messages and set reading challenges.</p>
        </div>
        <Button size="lg" onClick={() => setAdding(true)}>
          <UserPlus /> Add an admin
        </Button>
      </div>
      {admins.length === 0 ? (
        <p className="mt-6 text-lg">Nobody yet. Only you can see the billionaires.</p>
      ) : (
        <ul className="mt-6 divide-y border-y">
          {admins.map((admin) => (
            <li key={admin.id} className="flex items-center gap-4 py-4">
              <PersonPhoto name={admin.name} photo={admin.photo} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold [overflow-wrap:anywhere]">{admin.name}</span>
                <span className="block truncate text-muted-foreground">{admin.email}</span>
              </span>
              <Button variant="secondary" disabled={setAdmin.isPending} aria-label={`Remove ${admin.name}`} onClick={() => setAdmin.mutate({ id: admin.id, admin: false })}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-3xl">Add an admin</DialogTitle>
            <DialogDescription>Choose who may follow the billionaires of the Corner.</DialogDescription>
          </DialogHeader>
          <PickPerson leaveOut={admins} busy={setAdmin.isPending} onPick={(id) => setAdmin.mutate({ id, admin: true })} />
        </DialogContent>
      </Dialog>
    </section>
  );
};

/** People who asked to join. Nobody gets in before one of the leaders approves them. */
const Requests = ({ requests }: { requests: CornerRequest[] }) => {
  const access = useCornerAccess();
  return (
    <section aria-labelledby="corner-requests" className="mb-14 rounded-[2rem] bg-brand p-6 text-white sm:p-10">
      <h2 id="corner-requests" className="text-3xl font-extrabold sm:text-4xl">
        {requests.length} {requests.length === 1 ? "person wants" : "people want"} to join
      </h2>
      <ul className="mt-6 divide-y divide-white/25 border-y border-white/25">
        {requests.map((person) => (
          <li key={person.id} className="flex flex-wrap items-center gap-4 py-5">
            <PersonPhoto name={person.name} photo={person.photo} className="bg-sky text-sky-foreground" />
            <div className="min-w-0 flex-1 basis-52">
              <p className="text-xl font-bold [overflow-wrap:anywhere]">{person.name}</p>
              <p className="[overflow-wrap:anywhere]">
                {person.email && `${person.email}, `}asked on {format(new Date(person.asked_at), "d MMMM")}
              </p>
              {person.note && <p className="mt-2 whitespace-pre-line text-lg [overflow-wrap:anywhere]">“{person.note}”</p>}
            </div>
            <div className="flex gap-2">
              <Button
                className="bg-flame text-flame-foreground hover:bg-flame/85"
                disabled={access.isPending}
                aria-label={`Approve ${person.name}`}
                onClick={() => access.mutate({ person, approved: true })}
              >
                <Check /> Approve
              </Button>
              <Button variant="secondary" disabled={access.isPending} aria-label={`Do not approve ${person.name}`} onClick={() => access.mutate({ person, approved: false })}>
                <X /> Not now
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Lets the super admin bring someone in who has not asked. */
const AddMember = ({ members }: { members: CornerPerson[] }) => {
  const access = useCornerAccess();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Button size="lg" onClick={() => setAdding(true)}>
        <UserPlus /> Add a billionaire
      </Button>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-3xl">Add a billionaire</DialogTitle>
            <DialogDescription>They can open the Corner at once, without asking.</DialogDescription>
          </DialogHeader>
          <PickPerson
            leaveOut={members}
            busy={access.isPending}
            onPick={(id) => access.mutate({ person: { id, name: "They" }, approved: true }, { onSuccess: () => setAdding(false) })}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

/** Reasons for missed days that the super admin has not decided on. Each of these members waits. */
const Reasons = ({ members, today }: { members: CornerMember[]; today: string }) => (
  <section aria-labelledby="corner-reasons" className="mb-14 rounded-[2rem] bg-ink p-6 text-white sm:p-10">
    <h2 id="corner-reasons" className="text-3xl font-extrabold sm:text-4xl">
      {members.length} {members.length === 1 ? "billionaire waits" : "billionaires wait"} for your answer
    </h2>
    <p className="mt-2 max-w-2xl text-lg">They missed a day and wrote why. Their next day opens when you decide.</p>
    <p className="mt-3 max-w-2xl">Restore everything keeps what they recorded, shows the day as restored and gives the streak back. The day itself adds 0. Restore only the streak gives the streak back, but the day stays missed.</p>
    <ul className="mt-6 divide-y divide-white/25 border-y border-white/25">
      {members.map(({ id, name, photo, waiting }) => (
        <li key={id} className="grid gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="flex min-w-0 items-start gap-4">
            <PersonPhoto name={name} photo={photo} className="bg-sky text-sky-foreground" />
            <div className="min-w-0">
              <p className="text-xl font-bold [overflow-wrap:anywhere]">{name}</p>
              <p>
                Missed {formatDay(waiting!.day)}
                {waiting!.missed > 1 && ` and the ${waiting!.missed === 2 ? "day" : `${waiting!.missed - 1} days`} before`}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">“{waiting!.reason}”</p>
            </div>
          </div>
          <DecideDay member={{ id, name }} day={waiting!.day} today={today} streak={waiting!.streak} />
        </li>
      ))}
    </ul>
  </section>
);

const CornerMembers = ({ serverDay, role }: { serverDay: string; role: CornerRole }) => {
  const today = useToday(serverDay);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const { data, isError, refetch } = useQuery({
    queryKey: [...OVERVIEW_KEY, today],
    queryFn: () => unwrap(api.get<CornerOverview>(`corner/members?day=${today}`)),
  });

  const found = (data?.members ?? [])
    .filter((member) => matches(search.trim().toLowerCase(), member.name, member.email))
    .sort((a, b) => b.full_days - a.full_days || a.name.localeCompare(b.name));
  const waiting = (data?.members ?? []).filter((member) => member.waiting).sort((a, b) => a.waiting!.day.localeCompare(b.waiting!.day));
  const lists: Record<Filter, CornerMember[]> = {
    all: found,
    full: found.filter((member) => member.week[member.week.length - 1] === 1),
    behind: found.filter((member) => member.owes_reason),
    unsigned: found.filter((member) => !member.signed),
  };

  return (
    <CornerFrame
      title="Billionaires"
      intro={role === "super" ? "Follow every billionaire in the Corner. Open one to see their reasons, their money and their plans, and to correct anything." : "Follow every billionaire in the Corner. Open one to see their habits, plans and money, and to correct them."}
      actions={<WriteMessage role={role} className="bg-flame text-flame-foreground hover:bg-flame" />}
    >
      {isError ? (
        <div>
          <p className="text-lg">We could not load the billionaires.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <p className="text-lg text-muted-foreground">Loading billionaires...</p>
      ) : (
        <>
          {role === "super" && waiting.length > 0 && <Reasons members={waiting} today={today} />}
          {data.requests.length > 0 && <Requests requests={data.requests} />}
          <CountFilters
            label="Show billionaires"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "Everyone", count: lists.all.length },
              { key: "full", label: "Finished today", count: lists.full.length },
              { key: "behind", label: "Missed yesterday, no reason yet", count: lists.behind.length },
              { key: "unsigned", label: "Not signed", count: lists.unsigned.length },
            ]}
          />
          <div className="mt-6 flex flex-wrap gap-3 [&>:first-child]:min-w-60 [&>:first-child]:flex-1">
            <SearchBox label={role === "super" ? "Search by name or email" : "Search by name"} value={search} onChange={setSearch} />
            {role === "super" && <AddMember members={data.members} />}
          </div>
          {lists[filter].length === 0 && <p className="py-14 text-2xl font-bold">{data.members.length === 0 ? "Nobody has been approved yet." : "Nobody is in this list."}</p>}
          <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {lists[filter].map((member) => (
              <li key={member.id}>
                <MemberCard member={member} />
              </li>
            ))}
          </ul>
          <Challenges challenges={data.challenges} today={today} />
          {role === "super" && <Seasons seasons={data.seasons} today={today} />}
          {data.admins && <Admins admins={data.admins} />}
        </>
      )}
    </CornerFrame>
  );
};

export default CornerMembers;
