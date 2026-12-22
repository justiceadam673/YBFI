"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

const EMPTY = { current: "", password: "", again: "" };

export const ChangePassword = ({ email }: { email: string }) => {
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (values.password !== values.again) {
      toast.error("The two new passwords are not the same.");
      return;
    }
    setSaving(true);
    const { error } = await api.post("auth/password", { current: values.current, password: values.password });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Your password is changed. Your other devices are signed out.");
    setValues(EMPTY);
  };

  const field = (key: keyof typeof values, label: string, autoComplete: string) => (
    <div className="space-y-2">
      <Label htmlFor={`password-${key}`}>{label}</Label>
      <Input
        id={`password-${key}`}
        type="password"
        required
        minLength={key === "current" ? undefined : 8}
        maxLength={key === "current" ? 200 : 72}
        autoComplete={autoComplete}
        value={values[key]}
        onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
      />
    </div>
  );

  return (
    <form onSubmit={save} className="space-y-5 rounded-[2rem] bg-card p-6 sm:p-10">
      <h2 className="text-3xl font-extrabold">Change your password</h2>
      {/* Tells password managers which account this is. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      {field("current", "Current password", "current-password")}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("password", "New password", "new-password")}
        {field("again", "New password again", "new-password")}
      </div>
      <p className="text-sm text-muted-foreground">Use at least 8 characters.</p>
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={saving}>
        {saving ? "Saving..." : "Change password"}
      </Button>
    </form>
  );
};
