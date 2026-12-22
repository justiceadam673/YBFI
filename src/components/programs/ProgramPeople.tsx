"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { DEFAULT_ROLE, type Participant, realEmail } from "@/lib/participants";
import type { Program } from "@/lib/programs";

type Registration = Participant & { custom_field_values?: Record<string, string> };

/** Everyone registered for one programme, with their answers. */
export const ProgramPeople = ({ program }: { program: Program }) => {
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["program-people", program.id],
    queryFn: () => unwrap(api.get<Registration[]>(`registrations?program_id=${program.id}`)),
  });
  const questions = program.custom_fields ?? [];

  const copy = async () => {
    const cell = (value?: string | null) => (value || "-").replace(/[\t\r\n]+/g, " ");
    const rows = [
      ["Name", "Email", "Phone", "Gender", "Coordinator", "Role", "Denomination", "Special request", ...questions.map((item) => item.label), "Registered"],
      ...data.map((person) => [
        person.name,
        realEmail(person),
        person.phone,
        person.gender,
        person.is_coordinator ? "Yes" : "No",
        person.role,
        person.denomination,
        person.special_request,
        ...questions.map((item) => person.custom_field_values?.[item.id]),
        format(new Date(person.created_at), "d MMM yyyy"),
      ]),
    ];
    try {
      await navigator.clipboard.writeText(rows.map((row) => row.map(cell).join("\t")).join("\n"));
      toast.success("Copied. You can paste it into a spreadsheet.");
    } catch {
      toast.error("Your browser did not allow copying.");
    }
  };

  const email = useMutation({
    mutationFn: () => unwrap(api.post<{ sent_to: string }>(`programs/${program.id}/report`)),
    onSuccess: ({ sent_to }) => toast.success(`The list was sent to ${sent_to}.`),
    onError: (error) => toast.error(error.message),
  });

  if (isPending) return <p className="py-8 text-muted-foreground">Loading people...</p>;
  if (isError) return <p className="py-8">We could not load the people. Close this and try again.</p>;
  if (!data.length) return <p className="py-8 text-lg font-semibold">Nobody has registered yet.</p>;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}>
          <Copy /> Copy the list
        </Button>
        <Button variant="secondary" disabled={email.isPending} onClick={() => email.mutate()}>
          <Mail /> {email.isPending ? "Sending..." : "Email it to me"}
        </Button>
      </div>
      <ul className="space-y-3">
        {data.map((person) => {
          const answers = [
            { label: "Denomination", value: person.denomination },
            { label: "Special request", value: person.special_request },
            ...questions.map((item) => ({ label: item.label, value: person.custom_field_values?.[item.id] })),
          ].filter((item) => item.value);
          return (
            <li key={person.id} className="rounded-2xl bg-card p-4">
              <div className="flex items-start gap-4">
                <PersonPhoto name={person.name} photo={person.photo_url} />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-bold">{person.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {[person.is_coordinator && "Coordinator", person.role || DEFAULT_ROLE, person.gender, person.phone, realEmail(person)].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              {answers.length > 0 && (
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  {answers.map((item) => (
                    <div key={item.label} className="[overflow-wrap:anywhere]">
                      <dt className="text-muted-foreground">{item.label}</dt>
                      <dd className="font-medium">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
