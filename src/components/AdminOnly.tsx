"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Loader2, Lock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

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
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>{needsAdmin ? "Set up the first admin" : "Admins only"}</CardTitle>
            <CardDescription>
              {needsAdmin
                ? "Enter the setup code to make your account the first admin."
                : "Your account doesn't have admin access. Ask an admin to turn it on in Manage Users."}
            </CardDescription>
          </CardHeader>
          {needsAdmin && (
            <CardContent>
              <form onSubmit={claim} className="space-y-3">
                <Input type="password" aria-label="Setup code" placeholder="Setup code" value={code} onChange={(e) => setCode(e.target.value)} />
                <Button className="w-full" disabled={saving || !code}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Become admin
                </Button>
              </form>
            </CardContent>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
