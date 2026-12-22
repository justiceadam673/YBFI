"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Eye, EyeOff, MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ProgramCover } from "@/components/programs/ProgramCover";
import { ProgramForm, type ProgramValues } from "@/components/programs/ProgramForm";
import { ProgramPeople } from "@/components/programs/ProgramPeople";
import { AdminPage, CountFilters } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { useRenderAt } from "@/hooks/useNow";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay, formatDayRange, formatMoment } from "@/lib/dates";
import { opensLater, type Program, programStatus, statusLabel } from "@/lib/programs";

type Filter = "all" | "open" | "upcoming" | "ended" | "hidden";
type OpenDialog = { kind: "create" } | { kind: "edit" | "people" | "remove"; program: Program };

const QUERY_KEY = ["admin-programs"];

interface ProgramCardProps {
  program: Program;
  busy: boolean;
  onPeople: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onOpenNow: () => void;
  onRemove: () => void;
}

const ProgramCard = ({ program, busy, onPeople, onEdit, onToggle, onOpenNow, onRemove }: ProgramCardProps) => {
  const reducedMotion = useCalmMotion();
  const status = programStatus(program);
  const { registration_count: count, max_participants: places } = program;
  return (
    <motion.li
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: 60 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden rounded-3xl bg-card md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <ProgramCover program={program} className="aspect-video md:aspect-auto md:min-h-72" />
      <div className="flex flex-col p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] md:text-3xl">{program.title}</h2>
          <span
            className={
              status === "open"
                ? "shrink-0 rounded-full bg-flame px-3 py-1 text-sm font-semibold text-flame-foreground"
                : status === "upcoming"
                  ? "shrink-0 rounded-full bg-sky px-3 py-1 text-sm font-semibold text-sky-foreground"
                  : "shrink-0 rounded-full bg-secondary px-3 py-1 text-sm font-semibold"
            }
          >
            {statusLabel[status]}
          </span>
        </div>
        <p className="mt-2 text-muted-foreground">
          {[formatDayRange(program.start_date, program.end_date), program.location].filter(Boolean).join(" · ")}
        </p>
        {opensLater(program.registration_opens_at) && (
          <p className="mt-1 font-semibold">Registration opens {formatMoment(program.registration_opens_at)}, Nigerian time</p>
        )}
        <p className="mt-1 text-muted-foreground">Last day to register: {formatDay(program.registration_deadline)}</p>

        <div className="mt-6">
          <p className="flex items-baseline gap-3">
            <span className="type-massive text-5xl tabular-nums md:text-6xl">{count}</span>
            <span className="font-semibold">{places ? `of ${places} places taken` : count === 1 ? "person registered" : "people registered"}</span>
          </p>
          {places && (
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary">
              <motion.div
                className="h-full origin-left rounded-full bg-brand"
                initial={reducedMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: Math.min(count / places, 1) }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          )}
        </div>

        <div className="mt-auto flex gap-2 pt-6">
          <Button className="flex-1 sm:flex-none" onClick={onPeople}>
            <Users /> See people
          </Button>
          <Button variant="secondary" className="flex-1 sm:flex-none" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" disabled={busy} aria-label={`More actions for ${program.title}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              {opensLater(program.registration_opens_at) && (
                <DropdownMenuItem onSelect={onOpenNow}>
                  <CalendarCheck className="h-4 w-4" /> Open registration now
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={onToggle}>
                {program.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {program.is_active ? "Hide from the site" : "Show on the site"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onRemove} className="text-destructive focus:bg-destructive focus:text-destructive-foreground">
                <Trash2 className="h-4 w-4" /> Delete programme
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.li>
  );
};

const AdminPrograms = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Program[]>("programs?all=1")),
    refetchInterval: 20_000,
  });
  useRenderAt(data.map((program) => program.registration_opens_at));
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const showError = (error: Error) => toast.error(error.message);

  const create = useMutation({
    mutationFn: (values: ProgramValues) => unwrap(api.post<Program>("programs", values)),
    onSuccess: (program) => {
      toast.success(
        !program.is_active
          ? `${program.title} is saved and hidden.`
          : opensLater(program.registration_opens_at)
            ? `${program.title} is on the schedule. Registration opens ${formatMoment(program.registration_opens_at)}.`
            : `${program.title} is open for registration.`
      );
      setFilter("all");
      close();
      return refresh();
    },
    onError: showError,
  });

  const update = useMutation({
    mutationFn: ({ program, changes }: { program: Program; changes: Partial<ProgramValues>; done: string }) =>
      unwrap(api.patch<Program>(`programs/${program.id}`, changes)),
    onSuccess: (_, { done }) => {
      toast.success(done);
      close();
      return refresh();
    },
    onError: showError,
  });

  const remove = useMutation({
    mutationFn: (program: Program) => unwrap(api.remove(`programs/${program.id}`)),
    onSuccess: (_, program) => {
      toast.success(`${program.title} was deleted.`);
      close();
      queryClient.invalidateQueries({ queryKey: ["admin-participants"] });
      return refresh();
    },
    onError: showError,
  });

  const withStatus = (...wanted: string[]) => data.filter((program) => wanted.includes(programStatus(program)));
  const lists: Record<Filter, Program[]> = {
    all: data,
    open: withStatus("open"),
    upcoming: withStatus("upcoming"),
    ended: withStatus("closed", "full"),
    hidden: withStatus("hidden"),
  };
  const shown = lists[filter];
  const removing = dialog?.kind === "remove" ? dialog.program : null;

  return (
    <AdminPage
      title="Programmes"
      intro="Create a programme, open it for registration and see who is coming."
      actions={
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85" onClick={() => setDialog({ kind: "create" })}>
          <Plus /> Create a programme
        </Button>
      }
    >
      {isPending ? (
        <p className="py-20 text-lg text-muted-foreground">Loading programmes...</p>
      ) : isError ? (
        <div className="py-20">
          <p className="text-lg">We could not load the programmes.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show programmes"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "All", count: lists.all.length },
              { key: "open", label: "Open", count: lists.open.length },
              { key: "upcoming", label: "Opening soon", count: lists.upcoming.length },
              { key: "ended", label: "Closed or full", count: lists.ended.length },
              { key: "hidden", label: "Hidden", count: lists.hidden.length },
            ]}
          />
          {shown.length === 0 && (
            <p className="py-16 text-2xl font-bold">{data.length ? "No programmes in this list." : "Create your first programme."}</p>
          )}
          <ul className="mt-6 space-y-5">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((program) => (
                <ProgramCard
                  key={program.id}
                  program={program}
                  busy={update.isPending && update.variables.program.id === program.id}
                  onPeople={() => setDialog({ kind: "people", program })}
                  onEdit={() => setDialog({ kind: "edit", program })}
                  onToggle={() =>
                    update.mutate({
                      program,
                      changes: { is_active: !program.is_active },
                      done: program.is_active ? `${program.title} is hidden.` : `${program.title} is on the site.`,
                    })
                  }
                  onOpenNow={() =>
                    update.mutate({
                      program,
                      changes: { registration_opens_at: null },
                      done: program.is_active ? `${program.title} is open for registration.` : `${program.title} has no opening date now, but it is still hidden.`,
                    })
                  }
                  onRemove={() => setDialog({ kind: "remove", program })}
                />
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}

      <Dialog open={dialog !== null && dialog.kind !== "remove"} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-w-2xl">
          {dialog?.kind === "create" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Create a programme</DialogTitle>
                <DialogDescription>Everyone who registers gets a tag with a design of their own.</DialogDescription>
              </DialogHeader>
              <ProgramForm saving={create.isPending} onSave={(values) => create.mutate(values)} />
            </>
          )}
          {dialog?.kind === "edit" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">Edit {dialog.program.title}</DialogTitle>
                <DialogDescription>Changes to the name, dates and place also show on tags.</DialogDescription>
              </DialogHeader>
              <ProgramForm
                program={dialog.program}
                saving={update.isPending}
                onSave={(changes) => update.mutate({ program: dialog.program, changes, done: "Programme saved." })}
              />
            </>
          )}
          {dialog?.kind === "people" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">{dialog.program.title}</DialogTitle>
                <DialogDescription>Approve people and send tags on the Participants page.</DialogDescription>
              </DialogHeader>
              <ProgramPeople program={dialog.program} />
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={remove.isPending}
        title={`Delete ${removing?.title ?? "this programme"}?`}
        description={
          removing?.registration_count
            ? `This also deletes ${removing.registration_count} ${removing.registration_count === 1 ? "registration" : "registrations"} and their tags. You can't undo this. To keep them, hide the programme instead.`
            : "You can't undo this."
        }
        confirmLabel="Delete programme"
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={close}
      />
    </AdminPage>
  );
};

export default AdminPrograms;
