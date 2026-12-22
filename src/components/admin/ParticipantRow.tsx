"use client";

import { format } from "date-fns";
import { Bell, Check, Crown, Eye, Mail, MoreHorizontal, Pencil, Phone, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { DEFAULT_ROLE, isApproved, type Participant, realEmail } from "@/lib/participants";

interface ParticipantRowProps {
  person: Participant;
  busy: boolean;
  onApprove: () => void;
  onNotify: () => void;
  onEmailTag: () => void;
  onViewTag: () => void;
  onEdit: () => void;
  onToggleCoordinator: () => void;
  onRemove: () => void;
}

export const ParticipantRow = ({ person, busy, onApprove, onNotify, onEmailTag, onViewTag, onEdit, onToggleCoordinator, onRemove }: ParticipantRowProps) => {
  const reducedMotion = useCalmMotion();
  const approved = isApproved(person);
  const email = realEmail(person);
  const history = [
    `Registered ${format(new Date(person.created_at), "d MMM yyyy")}`,
    person.tag_notified_at && `Notified ${format(new Date(person.tag_notified_at), "d MMM")}`,
    person.tag_sent_at && `Tag emailed ${format(new Date(person.tag_sent_at), "d MMM")}`,
  ].filter(Boolean);

  return (
    <motion.li
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 120 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-3xl bg-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-4 sm:gap-6">
        <PersonPhoto name={person.name} photo={person.photo_url} className="h-16 w-16 text-xl sm:h-24 sm:w-24 sm:rounded-3xl sm:text-3xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-2xl">{person.name}</h3>
              <p className="mt-1 font-medium">
                {person.role || DEFAULT_ROLE}
                <span className="text-muted-foreground"> · {person.participant_code || "No code yet"}</span>
              </p>
            </div>
            <span
              className={
                approved
                  ? "shrink-0 rounded-full bg-sky px-3 py-1 text-sm font-semibold text-sky-foreground"
                  : "shrink-0 rounded-full bg-flame px-3 py-1 text-sm font-semibold text-flame-foreground"
              }
            >
              {approved ? "Approved" : "Waiting"}
            </span>
          </div>
          {person.is_coordinator && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0a0d24] px-3 py-1 text-sm font-bold text-flame ring-2 ring-flame">
              <Crown className="h-4 w-4" aria-hidden="true" /> Coordinator
            </p>
          )}
          {person.programs?.title && <p className="mt-2 text-muted-foreground">{person.programs.title}</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-5 lg:ml-[7.5rem] lg:mt-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 text-sm text-muted-foreground">
          <p className="flex flex-wrap gap-x-5 gap-y-1.5">
            {person.phone && (
              <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 hover:text-foreground">
                <Phone className="h-4 w-4" aria-hidden="true" /> {person.phone}
              </a>
            )}
            {email ? (
              <a href={`mailto:${email}`} className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere] hover:text-foreground">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" /> {email}
              </a>
            ) : (
              <span>No email</span>
            )}
          </p>
          <p>{history.join(" · ")}</p>
        </div>

        <div className="flex shrink-0 gap-2">
          {approved ? (
            <Button className="flex-1 sm:flex-none" disabled={busy} onClick={onNotify}>
              <Bell /> Notify
            </Button>
          ) : (
            <Button className="flex-1 sm:flex-none" disabled={busy} onClick={onApprove}>
              <Check /> Approve
            </Button>
          )}
          <Button variant="secondary" className="flex-1 sm:flex-none" onClick={onViewTag}>
            <Eye /> View tag
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" disabled={busy} aria-label={`More actions for ${person.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil className="h-4 w-4" /> Edit details and role
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onToggleCoordinator}>
                <Crown className="h-4 w-4" /> {person.is_coordinator ? "Remove as coordinator" : "Make coordinator"}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!email} onSelect={onEmailTag}>
                <Mail className="h-4 w-4" /> {email ? "Email the tag" : "Add an email to send the tag"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onRemove} className="text-destructive focus:bg-destructive focus:text-destructive-foreground">
                {approved ? <Trash2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
                {approved ? "Delete registration" : "Reject registration"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.li>
  );
};
