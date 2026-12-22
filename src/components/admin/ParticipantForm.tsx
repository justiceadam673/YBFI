"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_ROLE, type Participant } from "@/lib/participants";

export interface ParticipantValues {
  program_id: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination: string;
  role: string;
  special_request: string;
}

interface ParticipantFormProps {
  /** The registration to edit. Without it, the form registers a walk-in. */
  person?: Participant;
  programs?: { id: string; title: string }[];
  saving: boolean;
  onSave: (values: ParticipantValues) => void;
}

const GENDERS = ["Male", "Female"];

export const ParticipantForm = ({ person, programs = [], saving, onSave }: ParticipantFormProps) => {
  const [values, setValues] = useState<ParticipantValues>({
    program_id: person?.program_id ?? (programs.length === 1 ? programs[0].id : ""),
    name: person?.name ?? "",
    email: person?.email ?? "",
    phone: person?.phone ?? "",
    gender: person?.gender || "Male",
    denomination: person?.denomination ?? "",
    role: person?.role || DEFAULT_ROLE,
    special_request: person?.special_request ?? "",
  });
  const set = (key: keyof ParticipantValues) => (value: string) => setValues((current) => ({ ...current, [key]: value }));
  const genders = GENDERS.includes(values.gender) ? GENDERS : [...GENDERS, values.gender];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      role: values.role.trim() || DEFAULT_ROLE,
    });
  };

  const field = (key: "name" | "email" | "phone" | "denomination" | "role", label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`participant-${key}`}>{label}</Label>
      <Input id={`participant-${key}`} value={values[key]} onChange={(event) => set(key)(event.target.value)} {...extra} />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      {!person && (
        <div className="space-y-2">
          <Label htmlFor="participant-program">Programme</Label>
          <Select value={values.program_id} onValueChange={set("program_id")}>
            <SelectTrigger id="participant-program">
              <SelectValue placeholder={programs.length ? "Choose a programme" : "No programmes yet"} />
            </SelectTrigger>
            <SelectContent>
              {programs.map((program) => (
                <SelectItem key={program.id} value={program.id}>
                  {program.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {field("name", "Full name", { required: true })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("phone", "Phone", { required: true, type: "tel" })}
        {field("email", person ? "Email" : "Email (optional)", { required: Boolean(person), type: "email" })}
        <div className="space-y-2">
          <Label htmlFor="participant-gender">Gender</Label>
          <Select value={values.gender} onValueChange={set("gender")}>
            <SelectTrigger id="participant-gender">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {genders.map((gender) => (
                <SelectItem key={gender} value={gender}>
                  {gender}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {field("denomination", "Denomination")}
      </div>
      {field("role", "Role on the tag", { placeholder: "Participant, Usher, Media..." })}
      <div className="space-y-2">
        <Label htmlFor="participant-notes">Notes</Label>
        <Textarea
          id="participant-notes"
          rows={3}
          value={values.special_request}
          onChange={(event) => set("special_request")(event.target.value)}
        />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={saving || !values.program_id}>
        {saving ? "Saving..." : person ? "Save changes" : "Register and make the tag"}
      </Button>
    </form>
  );
};
