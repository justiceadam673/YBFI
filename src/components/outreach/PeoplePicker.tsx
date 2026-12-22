"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, FileUp, X } from "lucide-react";
import { toast } from "sonner";
import { useOptOuts } from "@/components/outreach/useOutreach";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { CONTACT_FILES, fileRows } from "@/lib/contactFile";
import { readContacts, showAddress, toAddress, toRows, withoutRepeats, type Channel, type Contact } from "@/lib/contacts";
import type { Participant } from "@/lib/participants";
import { cn } from "@/lib/utils";

interface Member {
  display_name: string | null;
  email?: string | null;
  phone: string | null;
}

export interface Audience {
  people: Contact[];
  /** Where the people came from, for the list of sent messages. */
  label: string;
}

const PASTE = {
  email: { label: "Paste email addresses", hint: "Ada Obi, ada@example.com\nben@example.com" },
  whatsapp: { label: "Paste phone numbers", hint: "Ada Obi, 0803 123 4567\n+44 7911 123456" },
} as const;

/** Chooses who gets a message: members, people registered for a programme, a pasted list or a file. */
export const PeoplePicker = ({ channel, onChange }: { channel: Channel; onChange: (audience: Audience) => void }) => {
  const picker = useRef<HTMLInputElement>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [pasted, setPasted] = useState("");
  const [files, setFiles] = useState<{ name: string; rows: string[][] }[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [reading, setReading] = useState(false);

  const members = useQuery({ queryKey: ["admin-users"], queryFn: () => unwrap(api.get<Member[]>("users")) });
  const participants = useQuery({ queryKey: ["outreach-participants"], queryFn: () => unwrap(api.get<Participant[]>("registrations")) });
  const optOuts = useOptOuts();

  const choices = useMemo(() => {
    const field = channel === "email" ? "email" : "phone";
    const contacts = (list: { name: string | null; value?: string | null }[]) =>
      withoutRepeats(list.flatMap(({ name, value }) => {
        const to = toAddress(channel, value);
        return to ? [{ name: name?.trim() || null, to }] : [];
      }));
    const programmes = new Map<string, Participant[]>();
    for (const person of participants.data ?? []) programmes.set(person.program_id, [...(programmes.get(person.program_id) ?? []), person]);
    return [
      { key: "members", label: "All members", contacts: contacts((members.data ?? []).map((member) => ({ name: member.display_name, value: member[field] }))) },
      ...[...programmes].map(([key, list]) => ({
        key,
        label: list[0].programs?.title ?? "A past programme",
        contacts: contacts(list.map((person) => ({ name: person.name, value: person[field] }))),
      })),
    ];
  }, [channel, members.data, participants.data]);

  const typed = useMemo(() => readContacts(toRows(pasted), channel), [pasted, channel]);
  const uploaded = useMemo(() => files.map((file) => ({ name: file.name, ...readContacts(file.rows, channel) })), [files, channel]);

  const { people, stopped } = useMemo(() => {
    const out = new Set((optOuts.data ?? []).filter((item) => item.channel === channel).map((item) => item.to));
    const everyone = withoutRepeats([
      ...choices.filter((choice) => groups.includes(choice.key)).flatMap((choice) => choice.contacts),
      ...typed.contacts,
      ...uploaded.flatMap((file) => file.contacts),
    ]);
    return { people: everyone.filter((person) => !out.has(person.to) && !removed.includes(person.to)), stopped: everyone.filter((person) => out.has(person.to)).length };
  }, [choices, groups, typed, uploaded, removed, optOuts.data, channel]);

  const label = [
    ...choices.filter((choice) => groups.includes(choice.key)).map((choice) => choice.label),
    ...(typed.contacts.length ? ["Pasted list"] : []),
    ...uploaded.filter((file) => file.contacts.length).map((file) => file.name),
  ].join(", ").slice(0, 300);

  useEffect(() => onChange({ people, label }), [people, label, onChange]);

  const addFiles = async (list: FileList | null) => {
    setReading(true);
    for (const file of list ?? []) {
      try {
        const rows = await fileRows(file);
        const { contacts } = readContacts(rows, channel);
        if (!contacts.length) toast.error(`We found no ${channel === "email" ? "email addresses" : "phone numbers"} in ${file.name}.`);
        else setFiles((current) => [...current.filter((item) => item.name !== file.name), { name: file.name, rows }]);
      } catch (error) {
        toast.error((error as Error).message);
      }
    }
    setReading(false);
    if (picker.current) picker.current.value = "";
  };

  const unread = [...typed.unread, ...uploaded.flatMap((file) => file.unread)];

  return (
    <div className="space-y-6">
      <div role="group" aria-label="Groups" className="flex flex-wrap gap-2">
        {choices.map((choice) => {
          const chosen = groups.includes(choice.key);
          return (
            <button
              key={choice.key}
              type="button"
              aria-pressed={chosen}
              disabled={!choice.contacts.length}
              onClick={() => setGroups(chosen ? groups.filter((key) => key !== choice.key) : [...groups, choice.key])}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-3xl px-5 py-2 text-left font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
                chosen ? "bg-foreground text-background" : "bg-secondary enabled:hover:bg-flame enabled:hover:text-flame-foreground"
              )}
            >
              {chosen && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {choice.label}
              <span className="tabular-nums opacity-70">{choice.contacts.length}</span>
            </button>
          );
        })}
      </div>
      {(members.isError || participants.isError) && <p className="text-destructive">We could not load every group. Reload the page to try again.</p>}

      <div className="space-y-2">
        <Label htmlFor={`${channel}-paste`}>{PASTE[channel].label}</Label>
        <Textarea
          id={`${channel}-paste`}
          rows={4}
          placeholder={PASTE[channel].hint}
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
        />
        {channel === "whatsapp" && <p className="text-sm text-muted-foreground">Numbers without a country code are read as Nigerian.</p>}
      </div>

      <div>
        <input ref={picker} type="file" multiple accept={CONTACT_FILES} className="hidden" aria-label="Upload a list" onChange={(event) => addFiles(event.target.files)} />
        <Button type="button" variant="secondary" disabled={reading} onClick={() => picker.current?.click()}>
          <FileUp /> {reading ? "Reading..." : "Upload a list"}
        </Button>
        <p className="mt-2 text-sm text-muted-foreground">Excel, CSV, text, or contacts saved from a phone (.vcf).</p>
        {uploaded.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {uploaded.map((file) => (
              <li key={file.name} className="flex max-w-full items-center gap-1 rounded-full bg-sky pl-4 text-sm font-semibold text-sky-foreground">
                <span className="truncate">{file.name}</span>
                <span className="tabular-nums opacity-70">{file.contacts.length}</span>
                <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((item) => item.name !== file.name))} className="flex h-10 w-10 shrink-0 items-center justify-center">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2" aria-live="polite">
        <p className="text-xl font-bold">
          {people.length === 0 ? "Nobody chosen yet" : people.length === 1 ? "1 person will get this" : `${people.length.toLocaleString("en-GB")} people will get this`}
        </p>
        {stopped > 0 && <p>{stopped} {stopped === 1 ? "person has" : "people have"} opted out and won't get it.</p>}
        {unread.length > 0 && (
          <details>
            <summary className="cursor-pointer font-semibold">{unread.length} {unread.length === 1 ? "line" : "lines"} we could not use</summary>
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm text-muted-foreground">
              {unread.slice(0, 200).map((line, index) => <li key={index} className="[overflow-wrap:anywhere]">{line}</li>)}
            </ul>
          </details>
        )}
        {people.length > 0 && (
          <details>
            <summary className="cursor-pointer font-semibold">See the list</summary>
            <ul className="mt-2 max-h-72 divide-y overflow-y-auto rounded-2xl bg-background px-4">
              {people.slice(0, 500).map((person) => (
                <li key={person.to} className="flex items-center gap-3 py-1">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{person.name ?? "No name"}</span>
                    <span className="block truncate text-sm text-muted-foreground">{showAddress(channel, person.to)}</span>
                  </span>
                  <button type="button" aria-label={`Leave out ${person.name ?? person.to}`} onClick={() => setRemoved([...removed, person.to])} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
              {people.length > 500 && <li className="py-3 text-sm text-muted-foreground">And {people.length - 500} more.</li>}
            </ul>
          </details>
        )}
        {removed.length > 0 && (
          <button type="button" onClick={() => setRemoved([])} className="font-semibold text-primary underline underline-offset-4">
            Put back the {removed.length} you left out
          </button>
        )}
      </div>
    </div>
  );
};
