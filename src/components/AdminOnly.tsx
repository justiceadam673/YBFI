"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PageFrame } from "@/components/site/PageFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

/**
 * Shows its children to admins and an explanation to everyone else.
 * This is only for display: the server checks the admin role on every call.
 */
export default function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading, refresh } = useAuth();
  const [needsAdmin, setNeedsAdmin] = useState(false);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isLoading || isAdmin) return;
    api.get<{ needs_admin: boolean }>("setup").then(({ data }) => setNeedsAdmin(Boolean(data?.needs_admin)));
  }, [isLoading, isAdmin]);

  if (isAdmin) return <>{children}</>;
  if (isLoading) return <div className="min-h-svh bg-ink" />;

  const claim = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { error } = await api.post("setup", { code });
    if (error) toast({ title: error.message, variant: "destructive" });
    else {
      toast({ title: "You are now an admin" });
      await refresh();
    }
    setSaving(false);
  };

  return (
    <PageFrame
      title={needsAdmin ? "First admin" : "Admins only"}
      intro={
        needsAdmin
          ? "Enter the setup code to make your account the first admin."
          : "Your account can't open this page. Ask an admin to add you in Manage users."
      }
      colour="bg-ink text-white"
    >
      {needsAdmin ? (
        <form onSubmit={claim} className="max-w-md space-y-3">
          <Input type="password" aria-label="Setup code" placeholder="Setup code" value={code} onChange={(event) => setCode(event.target.value)} />
          <Button size="lg" className="w-full" disabled={saving || !code}>
            {saving ? "Checking..." : "Become admin"}
          </Button>
        </form>
      ) : (
        <Button asChild size="lg">
          <TransitionLink href="/" label="Home">
            Go to the home page
          </TransitionLink>
        </Button>
      )}
    </PageFrame>
  );
}
