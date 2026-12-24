"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_ROLE } from "@/lib/participants";
import type { Program } from "@/lib/programs";
import { cn } from "@/lib/utils";

export interface RegisterValues {
  program_id: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  denomination: string | null;
  special_request: string | null;
  role: string;
  custom_field_values: Record<string, string>;
}

interface RegisterFormProps {
  program: Program;
  initial: { name: string; email: string; phone: string; gender: string; denomination: string };
  saving: boolean;
  onSave: (values: RegisterValues) => void;
}

export const RegisterForm = ({ program, initial, saving, onSave }: RegisterFormProps) => {
  const [values, setValues] = useState({ ...initial, special_request: "", role: "" });
  const [gender, setGender] = useState(initial.gender);
  const [serving, setServing] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      program_id: program.id,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      gender,
      denomination: values.denomination.trim() || null,
      special_request: values.special_request.trim() || null,
      role: (serving && values.role.trim()) || DEFAULT_ROLE,
      custom_field_values: answers,
    });
  };

  const field = (key: "name" | "email" | "phone" | "denomination" | "role", label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`register-${key}`}>{label}</Label>
      <Input
        id={`register-${key}`}
        value={values[key]}
        onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
        {...extra}
      />
    </div>
  );

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      {field("name", "Full name", { required: true, maxLength: 200, autoComplete: "name" })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("phone", "Phone", { required: true, type: "tel", maxLength: 40, autoComplete: "tel" })}
        {field("email", "Email", { required: true, type: "email", autoComplete: "email" })}
        <div className="space-y-2">
          <Label htmlFor="register-gender">Gender</Label>
          <Select value={gender} onValueChange={setGender}>
            <SelectTrigger id="register-gender">
              <SelectValue placeholder="Choose" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {field("denomination", "Church (optional)", { maxLength: 200 })}
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">How are you coming?</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { value: false, label: "To take part" },
            { value: true, label: "To serve" },
          ].map((option) => (
            <label
              key={option.label}
              className={cn(
                "cursor-pointer rounded-2xl p-4 text-center font-semibold transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                serving === option.value ? "bg-brand text-white" : "bg-secondary hover:bg-sky hover:text-sky-foreground"
              )}
            >
              <input
                type="radio"
                name="register-serving"
                className="sr-only"
                checked={serving === option.value}
                onChange={() => setServing(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
        {serving && field("role", "Your role, as it will show on your tag", { required: true, maxLength: 100, placeholder: "Usher, Media, Volunteer..." })}
      </fieldset>

      {(program.custom_fields ?? []).map((item) => (
        <div key={item.id} className="space-y-2">
          <Label htmlFor={`register-${item.id}`}>{item.required ? item.label : `${item.label} (optional)`}</Label>
          <Input
            id={`register-${item.id}`}
            required={item.required}
            maxLength={2000}
            value={answers[item.id] ?? ""}
            onChange={(event) => setAnswers((current) => ({ ...current, [item.id]: event.target.value }))}
          />
        </div>
      ))}

      <div className="space-y-2">
        <Label htmlFor="register-request">Anything we should know? (optional)</Label>
        <Textarea
          id="register-request"
          rows={3}
          maxLength={3000}
          value={values.special_request}
          onChange={(event) => setValues((current) => ({ ...current, special_request: event.target.value }))}
        />
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={saving || !gender}>
        {saving ? "Registering..." : gender ? "Register and get my tag" : "Choose your gender to continue"}
      </Button>
    </form>
  );
};
