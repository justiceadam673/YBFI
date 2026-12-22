"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

const ResetPassword = () => {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const { refresh } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await api.post("auth/reset", { token, password });
    setSaving(false);
    if (error) {
      toast({ title: "Could not save your password", description: error.message, variant: "destructive" });
      return;
    }
    await refresh();
    toast({ title: "Password saved", description: "You are now signed in." });
    router.replace("/");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <h1 className="text-4xl font-extrabold tracking-tight lg:text-5xl">Choose a new password</h1>
        <p className="mb-8 mt-2 text-muted-foreground">
          {token ? "Use at least 8 characters." : "This link is incomplete. Please open the full link you were sent."}
        </p>
        {token && (
            <form onSubmit={save} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Repeat the password</Label>
                <Input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              <Button className="w-full" size="lg" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save password
              </Button>
            </form>
        )}
      </div>
    </main>
  );
};

export default ResetPassword;
