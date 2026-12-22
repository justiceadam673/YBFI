"use client";

import { type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { Letterhead } from "@/lib/letters";

const FIELDS: { part: keyof Letterhead; label: string; type?: string; max: number }[] = [
  { part: "phone", label: "Phone number", type: "tel", max: 60 },
  { part: "email", label: "Email", type: "email", max: 100 },
  { part: "address", label: "Address", max: 120 },
  { part: "motto", label: "Motto", max: 80 },
  { part: "website", label: "Website link", type: "url", max: 300 },
  { part: "telegram", label: "Telegram link", type: "url", max: 300 },
  { part: "whatsapp", label: "WhatsApp group link", type: "url", max: 300 },
  { part: "signatory", label: "Who usually signs", max: 100 },
  { part: "role", label: "Their position", max: 200 },
];

interface LetterheadFormProps {
  details: Letterhead;
  onChange: (details: Letterhead) => void;
  onSaved: (details: Letterhead) => void;
}

/** The contact details at the foot of every letter. Changes show in the preview at once and are kept for later letters when saved. */
export const LetterheadForm = ({ details, onChange, onSaved }: LetterheadFormProps) => {
  const save = useMutation({
    mutationFn: () => unwrap(api.put("letters/letterhead", details)),
    onSuccess: () => {
      onSaved(details);
      toast.success("Saved. Every new letter uses these details.");
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {FIELDS.map(({ part, label, type = "text", max }) => (
          <div key={part} className="space-y-2">
            <Label htmlFor={`letterhead-${part}`}>{label}</Label>
            <Input id={`letterhead-${part}`} type={type} maxLength={max} value={details[part]} onChange={(event) => onChange({ ...details, [part]: event.target.value })} />
          </div>
        ))}
      </div>
      <p className="text-muted-foreground">Leave a box empty to take it off the letter. The three links also make the QR codes.</p>
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save for every letter"}</Button>
    </form>
  );
};
