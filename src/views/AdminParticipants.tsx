"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { ParticipantForm, type ParticipantValues } from "@/components/admin/ParticipantForm";
import { ParticipantRow } from "@/components/admin/ParticipantRow";
import ParticipantTag from "@/components/ParticipantTag";
import { AdminPage, CountFilters } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { isApproved, type Participant, toTagData } from "@/lib/participants";

type Filter = "waiting" | "approved" | "coordinators" | "all";
type OpenDialog = { kind: "walk-in" } | { kind: "edit" | "tag" | "remove"; person: Participant };

const QUERY_KEY = ["admin-participants"];
const ALL_PROGRAMS = "all";

const emptyText: Record<Filter, string> = {
  waiting: "Nobody is waiting for approval.",
  approved: "No approved participants yet.",
  coordinators: "No coordinators yet. Open the menu beside a person to make them one.",
  all: "No registrations yet.",
};

const AdminParticipants = () => {
  const queryClient = useQueryClient();
  // The square code on a tag opens this page with that person's ID.
  const scanned = useSearchParams().get("find") ?? "";
  const [search, setSearch] = useState(scanned);
  const [chosenFilter, setFilter] = useState<Filter | null>(scanned ? "all" : null);
  const [programId, setProgramId] = useState(ALL_PROGRAMS);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Participant[]>("registrations")),
  });
  const { data: programs = [] } = useQuery({
    queryKey: ["admin-programs"],
    queryFn: () => unwrap(api.get<{ id: string; title: string }[]>("programs?all=1")),
  });

  const setPeople = (change: (people: Participant[]) => Participant[]) =>
    queryClient.setQueryData<Participant[]>(QUERY_KEY, (current) => change(current ?? []));
  const showError = (error: Error) => toast.error(error.message);

  const update = useMutation({
    mutationFn: ({ person, changes }: { person: Participant; changes: Record<string, unknown>; done: string }) =>
      unwrap(api.patch<Participant>(`registrations/${person.id}`, changes)),
    onSuccess: (saved, { done }) => {
      setPeople((people) => people.map((person) => (person.id === saved.id ? saved : person)));
      toast.success(done);
    },
    onError: showError,
  });

  const emailTag = useMutation({
    mutationFn: (person: Participant) => unwrap(api.post<{ tag_sent_at: string }>(`registrations/${person.id}/email-tag`)),
    onSuccess: ({ tag_sent_at }, person) => {
      setPeople((people) => people.map((item) => (item.id === person.id ? { ...item, tag_sent_at } : item)));
      toast.success(`Tag emailed to ${person.email}`);
    },
    onError: showError,
  });

  const register = useMutation({
    mutationFn: (values: ParticipantValues) => unwrap(api.post<Participant>("registrations", { walk_in: true, ...values })),
    onSuccess: (person) => {
      setPeople((people) => [person, ...people]);
      toast.success(`${person.name} is registered.`);
      setDialog({ kind: "tag", person });
    },
    onError: showError,
  });

  const remove = useMutation({
    mutationFn: (person: Participant) =>
      unwrap(api.remove<{ emailed: boolean }>(`registrations/${person.id}${isApproved(person) ? "?notify=1" : ""}`)),
    onSuccess: ({ emailed }, person) => {
      setPeople((people) => people.filter((item) => item.id !== person.id));
      toast.success(emailed ? `${person.name} was removed and told by email.` : `${person.name} was removed. No email was sent.`);
      close();
    },
    onError: showError,
  });

  const saveEdit = (person: Participant, { program_id: _, ...values }: ParticipantValues) =>
    update.mutate({ person, changes: values, done: "Details saved." }, { onSuccess: close });

  const words = search.trim().toLowerCase();
  const found = data.filter(
    (person) =>
      (programId === ALL_PROGRAMS || person.program_id === programId) &&
      (!words ||
        [person.name, person.participant_code, person.email, person.phone, person.role].some((value) =>
          value?.toLowerCase().includes(words)
        ))
  );
  const waiting = found.filter((person) => !isApproved(person));
  const approved = found.filter(isApproved);
  const coordinators = found.filter((person) => person.is_coordinator);
  // Open on whoever needs a decision, and stay there while they are being approved.
  const [startFilter, setStartFilter] = useState<Filter | null>(null);
  if (!isPending && !startFilter) setStartFilter(waiting.length ? "waiting" : "all");
  const filter = chosenFilter ?? startFilter ?? "waiting";
  const shown = { waiting, approved, coordinators, all: found }[filter];

  const busyId = update.isPending ? update.variables.person.id : emailTag.isPending ? emailTag.variables.id : null;
  const removing = dialog?.kind === "remove" ? dialog.person : null;

  return (
    <AdminPage
      title="Participants"
      intro="Approve registrations, set roles and send people their tags."
      actions={
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => setDialog({ kind: "walk-in" })}>
          <UserPlus /> Register a walk-in
        </Button>
      }
    >
      {isPending ? (
        <p className="py-20 text-lg text-muted-foreground">Loading participants...</p>
      ) : isError ? (
        <div className="py-20">
          <p className="text-lg">We could not load the participants.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show participants"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "waiting", label: "Waiting", count: waiting.length },
              { key: "approved", label: "Approved", count: approved.length },
              { key: "coordinators", label: "Coordinators", count: coordinators.length },
              { key: "all", label: "Everyone", count: found.length },
            ]}
          />

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Search participants"
                placeholder="Search by name, code, phone or role"
                className="pl-12"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            {programs.length > 1 && (
              <Select value={programId} onValueChange={setProgramId}>
                <SelectTrigger aria-label="Programme" className="sm:w-72">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_PROGRAMS}>All programmes</SelectItem>
                  {programs.map((program) => (
                    <SelectItem key={program.id} value={program.id}>
                      {program.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {shown.length === 0 && (
            <p className="py-16 text-2xl font-bold">{words ? "Nobody matches your search here." : emptyText[filter]}</p>
          )}
          <ul className="mt-6 space-y-4 overflow-x-clip">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((person) => (
                <ParticipantRow
                  key={person.id}
                  person={person}
                  busy={busyId === person.id}
                  onApprove={() => update.mutate({ person, changes: { tag_status: "approved" }, done: `${person.name} is approved.` })}
                  onNotify={() =>
                    update.mutate({ person, changes: { notify: true }, done: `${person.name} will see their tag on their next visit.` })
                  }
                  onEmailTag={() => emailTag.mutate(person)}
                  onViewTag={() => setDialog({ kind: "tag", person })}
                  onToggleCoordinator={() =>
                    update.mutate({
                      person,
                      changes: { is_coordinator: !person.is_coordinator },
                      done: person.is_coordinator ? `${person.name} is no longer a coordinator.` : `${person.name} is now a coordinator.`,
                    })
                  }
                  onEdit={() => setDialog({ kind: "edit", person })}
                  onRemove={() => setDialog({ kind: "remove", person })}
                />
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}

      <Dialog open={dialog !== null && dialog.kind !== "remove"} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          {dialog?.kind === "walk-in" && (
            <>
              <DialogHeader>
                <DialogTitle>Register a walk-in</DialogTitle>
                <DialogDescription>For someone without an account. Their tag is approved straight away.</DialogDescription>
              </DialogHeader>
              <ParticipantForm programs={programs} saving={register.isPending} onSave={(values) => register.mutate(values)} />
            </>
          )}
          {dialog?.kind === "edit" && (
            <>
              <DialogHeader>
                <DialogTitle>Edit {dialog.person.name}</DialogTitle>
                <DialogDescription>Changes also show on their tag.</DialogDescription>
              </DialogHeader>
              <ParticipantForm person={dialog.person} saving={update.isPending} onSave={(values) => saveEdit(dialog.person, values)} />
            </>
          )}
          {dialog?.kind === "tag" && (
            <>
              <DialogHeader>
                <DialogTitle>Participant tag</DialogTitle>
                <DialogDescription>{dialog.person.programs?.title ?? "Preview and download."}</DialogDescription>
              </DialogHeader>
              <ParticipantTag data={toTagData(dialog.person)} allowUpload={false} allowDownload onSaved={() => refetch()} />
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={remove.isPending}
        title={removing && !isApproved(removing) ? `Reject ${removing.name}?` : `Delete ${removing?.name ?? "this registration"}?`}
        description="This removes the registration and the tag for good. They can register again."
        confirmLabel={removing && !isApproved(removing) ? "Reject registration" : "Delete registration"}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={close}
      />
    </AdminPage>
  );
};

export default AdminParticipants;
