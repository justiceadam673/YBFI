"use client";

import { type ComponentProps, type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Profile, useAuth } from "@/hooks/useAuth";
import { daysIn, detailsSchema, MONTHS } from "@/lib/details";

const start = (profile: Profile) => ({
  full_name: profile.full_name ?? profile.display_name ?? "",
  phone: profile.phone ?? "",
  street: profile.street ?? "",
  city: profile.city ?? profile.location ?? "",
  state: profile.state ?? "",
  country: profile.country ?? "Nigeria",
  gender: profile.gender ?? "",
  birth_day: profile.birth_day ? String(profile.birth_day) : "",
  birth_month: profile.birth_month ? String(profile.birth_month) : "",
  church: profile.church ?? "",
  emergency_name: profile.emergency_name ?? "",
  emergency_phone: profile.emergency_phone ?? "",
});
type Values = ReturnType<typeof start>;

interface DetailsFormProps {
  profile: Profile;
  email: string;
  label: string;
  onSaved: () => void;
}

/** The details every member gives, on /details the first time and on their profile afterwards. */
export const DetailsForm = ({ profile, email, label, onSaved }: DetailsFormProps) => {
  const { saveDetails } = useAuth();
  const [values, setValues] = useState(() => start(profile));
  const [saving, setSaving] = useState(false);
  const set = (key: keyof Values, value: string) => setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const details = detailsSchema.safeParse({
      ...values,
      birth_day: values.birth_day ? Number(values.birth_day) : undefined,
      birth_month: values.birth_month ? Number(values.birth_month) : undefined,
    });
    if (!details.success) {
      const issue = details.error.issues[0];
      toast.error(issue.message);
      document.getElementById(`details-${String(issue.path[0] ?? "")}`)?.focus();
      return;
    }
    setSaving(true);
    const { error } = await saveDetails(details.data);
    setSaving(false);
    if (error) toast.error(error.message);
    else onSaved();
  };

  const field = (key: keyof Values, text: string, extra: ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`details-${key}`}>{text}</Label>
      <Input id={`details-${key}`} value={values[key]} onChange={(event) => set(key, event.target.value)} {...extra} />
    </div>
  );

  const choice = (key: keyof Values, text: string, options: { value: string; label: string }[]) => (
    <div className="space-y-2">
      <Label htmlFor={`details-${key}`}>{text}</Label>
      <Select value={values[key]} onValueChange={(value) => set(key, value)}>
        <SelectTrigger id={`details-${key}`}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const days = daysIn(Number(values.birth_month) || 1);

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset className="space-y-4">
        <legend className="mb-4 text-2xl font-extrabold">About you</legend>
        {field("full_name", "Full name", { required: true, maxLength: 200, autoComplete: "name" })}
        <div className="space-y-2">
          <Label htmlFor="details-email">Email</Label>
          <Input id="details-email" type="email" value={email} readOnly aria-describedby="details-email-help" className="bg-secondary" />
          <p id="details-email-help" className="text-sm text-muted-foreground">You sign in with this email.</p>
        </div>
        {field("phone", "Phone number (WhatsApp)", { required: true, type: "tel", maxLength: 40, autoComplete: "tel", placeholder: "0803 000 0000" })}
        {choice("gender", "Gender", [{ value: "male", label: "Male" }, { value: "female", label: "Female" }])}
        <div className="grid grid-cols-2 gap-4">
          {choice("birth_month", "Birthday month", MONTHS.map((month, index) => ({ value: String(index + 1), label: month })))}
          {choice("birth_day", "Birthday day", Array.from({ length: days }, (_, index) => ({ value: String(index + 1), label: String(index + 1) })))}
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-2xl font-extrabold">Your address</legend>
        {field("street", "House number and street", { required: true, maxLength: 200, autoComplete: "street-address" })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("city", "City or town", { required: true, maxLength: 100, autoComplete: "address-level2" })}
          {field("state", "State", { required: true, maxLength: 100, autoComplete: "address-level1" })}
        </div>
        {field("country", "Country", { required: true, maxLength: 100, autoComplete: "country-name" })}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-2xl font-extrabold">Good to have</legend>
        {field("church", "Church (optional)", { maxLength: 200 })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("emergency_name", "Emergency contact's name (optional)", { maxLength: 200, autoComplete: "off" })}
          {field("emergency_phone", "Emergency contact's phone (optional)", { type: "tel", maxLength: 40, autoComplete: "off" })}
        </div>
      </fieldset>

      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving..." : label}
      </Button>
    </form>
  );
};
