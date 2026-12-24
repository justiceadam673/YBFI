"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Settings2 } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import ParticipantTag from "@/components/ParticipantTag";
import { ProgramCover } from "@/components/programs/ProgramCover";
import { RegisterForm, type RegisterValues } from "@/components/programs/RegisterForm";
import { UpcomingProgram } from "@/components/programs/UpcomingProgram";
import { PageHeading } from "@/components/site/PageHeading";
import { TransitionLink } from "@/components/site/PageTransition";
import { TagArtwork } from "@/components/TagArtwork";
import { CoordinatorArtwork } from "@/components/tags/CoordinatorTag";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { useRenderAt } from "@/hooks/useNow";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay, formatDayRange } from "@/lib/dates";
import { DEFAULT_ROLE, isApproved, type Participant, toTagData } from "@/lib/participants";
import { opensLater, type Program, type ProgramStatus, programStatus } from "@/lib/programs";
import { FLAME, INK, WHITE } from "@/lib/tagArt";
import { tagArtFor } from "@/lib/tagDesigns";
import { cn } from "@/lib/utils";

const PROGRAMS_KEY = ["programs"];
const MINE_KEY = ["my-registrations"];

const closedText: Record<ProgramStatus, string> = {
  upcoming: "Not open yet",
  open: "Register",
  full: "All places are taken",
  closed: "Registration has closed",
  hidden: "Not open",
};

interface ProgramPanelProps {
  program: Program;
  mine?: Participant;
  flipped: boolean;
  onRegister: () => void;
  onViewTag: () => void;
}

const ProgramPanel = ({ program, mine, flipped, onRegister, onViewTag }: ProgramPanelProps) => {
  const reducedMotion = useCalmMotion();
  const status = programStatus(program);
  const placesLeft = program.max_participants ? Math.max(program.max_participants - program.registration_count, 0) : null;
  return (
    <motion.li
      initial={reducedMotion ? false : { opacity: 0, y: 90 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      className="group overflow-hidden rounded-[2rem] bg-card md:grid md:grid-cols-2"
    >
      <ProgramCover
        program={program}
        className={cn(
          "aspect-[4/3] md:aspect-auto md:min-h-[30rem] [&>*]:transition-transform [&>*]:duration-1000 motion-safe:group-hover:[&>*]:scale-105",
          flipped && "md:order-2"
        )}
      />
      <div className="flex flex-col p-6 sm:p-10">
        <h3 className="text-[clamp(2rem,5vw,3.75rem)] font-black leading-[0.95] tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
          {program.title}
        </h3>
        {program.description && <p className="mt-5 max-w-prose whitespace-pre-wrap text-lg [overflow-wrap:anywhere]">{program.description}</p>}
        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5">
          {[
            { label: "Date", value: formatDayRange(program.start_date, program.end_date) },
            { label: "Place", value: program.location },
            { label: "Register by", value: formatDay(program.registration_deadline) },
            { label: "Places left", value: placesLeft?.toString() },
          ]
            .filter((item) => item.value)
            .map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-sm text-muted-foreground">{item.label}</dt>
                <dd className="text-lg font-bold leading-snug [overflow-wrap:anywhere]">{item.value}</dd>
              </div>
            ))}
        </dl>
        <div className="mt-auto pt-8">
          {mine ? (
            <div className="flex flex-wrap items-center gap-4">
              <Button size="lg" onClick={onViewTag}>
                See my tag
              </Button>
              <p className="flex items-center gap-2 font-semibold">
                <Check className="h-5 w-5" aria-hidden="true" /> You are registered
              </p>
            </div>
          ) : (
            <Button size="lg" className="w-full sm:w-auto" disabled={status !== "open"} onClick={onRegister}>
              {closedText[status]}
            </Button>
          )}
        </div>
      </div>
    </motion.li>
  );
};

const TagCard = ({ person, onOpen }: { person: Participant; onOpen: () => void }) => {
  const { is_coordinator: coordinator } = person;
  const art = tagArtFor(person.participant_code!, person.tag_design);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group block w-full overflow-hidden rounded-[2rem] text-left focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary"
        style={{ backgroundColor: coordinator ? INK : art.palette.base, color: coordinator ? WHITE : art.palette.onBase }}
      >
        <span className="relative block h-56 overflow-hidden">
          {coordinator ? (
            <CoordinatorArtwork className="transition-transform duration-1000 motion-safe:group-hover:scale-110" />
          ) : (
            <TagArtwork art={art} className="transition-transform duration-1000 motion-safe:group-hover:scale-110" />
          )}
        </span>
        <span className="block px-6 py-3 font-extrabold" style={{ backgroundColor: coordinator ? FLAME : art.palette.accent, color: coordinator ? INK : art.palette.onAccent }}>
          {coordinator ? "COORDINATOR" : person.role || DEFAULT_ROLE}
        </span>
        <span className="block p-6">
          <span className="block text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">
            {person.programs?.title ?? "YBFI programme"}
          </span>
          <span className="mt-2 block font-semibold">{person.participant_code}</span>
          <span className="mt-5 block font-bold underline decoration-2 underline-offset-4">
            {isApproved(person) ? "Open and download" : "Open. Waiting for approval"}
          </span>
        </span>
      </button>
    </li>
  );
};

const Registration = () => {
  const { user, profile, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [registeringFor, setRegisteringFor] = useState<Program | null>(null);
  const [openTag, setOpenTag] = useState<{ person: Participant; isNew: boolean } | null>(null);

  const programs = useQuery({
    queryKey: PROGRAMS_KEY,
    queryFn: () => unwrap(api.get<Program[]>("programs")),
    refetchInterval: 20_000,
  });
  const mine = useQuery({
    queryKey: MINE_KEY,
    queryFn: () => unwrap(api.get<Participant[]>("registrations?mine=1")),
    enabled: Boolean(user),
    refetchInterval: 20_000,
  });
  const myRegistrations = (mine.data ?? []).filter((person) => person.tag_status !== "rejected");
  const myTags = myRegistrations.filter((person) => person.participant_code);

  const register = useMutation({
    mutationFn: ({ values }: { program: Program; values: RegisterValues }) => unwrap(api.post<Participant>("registrations", values)),
    onSuccess: (saved, { program }) => {
      const { title, image_url, start_date, end_date, location } = program;
      setRegisteringFor(null);
      setOpenTag({ person: { ...saved, programs: { title, image_url, start_date, end_date, location } }, isNew: true });
      queryClient.invalidateQueries({ queryKey: PROGRAMS_KEY });
      return queryClient.invalidateQueries({ queryKey: MINE_KEY });
    },
    onError: (error) => toast.error(error.message),
  });

  const all = programs.data ?? [];
  useRenderAt(all.map((program) => program.registration_opens_at));
  const isMine = (program: Program) => myRegistrations.some((person) => person.program_id === program.id);
  // Someone who already has a tag sees the programme in the main list, where the tag is.
  const isScheduled = (program: Program) => programStatus(program) === "upcoming" && !isMine(program);
  const schedule = all
    .flatMap((program) => (isScheduled(program) && opensLater(program.registration_opens_at) ? [{ program, opensAt: program.registration_opens_at }] : []))
    .sort((a, b) => a.opensAt.localeCompare(b.opensAt));
  // Open programmes first. The server already sorts them by date.
  const list = all.filter((program) => !isScheduled(program)).sort(
    (a, b) => Number(programStatus(b) === "open") - Number(programStatus(a) === "open")
  );

  const programmeList = (list.length > 0 || schedule.length === 0) && (
    <section key="programmes">
      <h2 className="text-4xl font-black tracking-tight md:text-6xl">Programmes</h2>
      {programs.isPending ? (
        <p className="py-12 text-lg text-muted-foreground">Loading programmes...</p>
      ) : programs.isError ? (
        <div className="py-12">
          <p className="text-lg">We could not load the programmes.</p>
          <Button className="mt-4" onClick={() => programs.refetch()}>
            Try again
          </Button>
        </div>
      ) : all.length === 0 ? (
        <p className="py-12 text-xl">There is no programme to register for right now. The next one will show here.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {list.map((program, index) => (
            <ProgramPanel
              key={program.id}
              program={program}
              flipped={index % 2 === 1}
              mine={myRegistrations.find((person) => person.program_id === program.id)}
              onRegister={() => setRegisteringFor(program)}
              onViewTag={() => {
                const person = myRegistrations.find((item) => item.program_id === program.id);
                if (person) setOpenTag({ person, isNew: false });
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );

  const scheduleList = schedule.length > 0 && (
    <section key="schedule">
      <h2 className="text-4xl font-black tracking-tight md:text-6xl">Opening soon</h2>
      <ul className="mt-8 space-y-6">
        {schedule.map((item) => (
          <UpcomingProgram key={item.program.id} {...item} />
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <PageHeading title="Registration" intro="Choose a programme, register and get your own tag." className="bg-brand text-white">
          {isAdmin && (
            <Button asChild size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85">
              <TransitionLink href="/admin-programs" label="Programmes">
                <Settings2 /> Manage programmes
              </TransitionLink>
            </Button>
          )}
        </PageHeading>

        <div className="mx-auto max-w-7xl space-y-20 px-5 py-12 sm:px-8 md:space-y-28 md:py-20">
          {myTags.length > 0 && (
            <section>
              <h2 className="text-4xl font-black tracking-tight md:text-6xl">Your tags</h2>
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {myTags.map((person) => (
                  <TagCard key={person.id} person={person} onOpen={() => setOpenTag({ person, isNew: false })} />
                ))}
              </ul>
            </section>
          )}

          {/* What people can register for now comes first. */}
          {list.some((program) => programStatus(program) === "open") ? [programmeList, scheduleList] : [scheduleList, programmeList]}
        </div>
      </main>
      <Footer />

      <Dialog open={registeringFor !== null} onOpenChange={(open) => !open && setRegisteringFor(null)}>
        <DialogContent className="max-w-xl">
          {registeringFor && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">{registeringFor.title}</DialogTitle>
                <DialogDescription>{formatDayRange(registeringFor.start_date, registeringFor.end_date)}</DialogDescription>
              </DialogHeader>
              <RegisterForm
                program={registeringFor}
                initial={{ name: profile?.full_name ?? profile?.display_name ?? "", email: user?.email ?? "", phone: profile?.phone ?? "", gender: profile?.gender ?? "", denomination: profile?.church ?? "" }}
                saving={register.isPending}
                onSave={(values) => register.mutate({ program: registeringFor, values })}
              />
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={openTag !== null} onOpenChange={(open) => !open && setOpenTag(null)}>
        <DialogContent className="max-w-md">
          {openTag && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">{openTag.isNew ? "You are registered" : "Your tag"}</DialogTitle>
                <DialogDescription>
                  {openTag.isNew
                    ? "Add your photo and choose a design you like."
                    : openTag.person.is_coordinator
                      ? "This is the coordinators' tag. Add your photo, then bring it with you."
                      : "Add your photo, choose a design, then bring your tag with you."}
                </DialogDescription>
              </DialogHeader>
              <ParticipantTag data={toTagData(openTag.person)} onSaved={() => mine.refetch()} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Registration;
