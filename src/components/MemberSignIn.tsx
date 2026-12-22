"use client";

import { useState } from "react";
import { KeyRound, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/api";

type Member = { user_id: string; email?: string | null; has_password?: boolean };

/** Lets an admin help a member who can't sign in: add a missing email, or copy a one-time password link. */
export default function MemberSignIn({ member, onChanged }: { member: Member; onChanged: () => void }) {
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<{ error: Error | null }>) => {
    setBusy(true);
    const { error } = await action();
    if (error) toast({ title: "That didn't work", description: error.message, variant: "destructive" });
    setBusy(false);
  };

  const saveEmail = () =>
    run(async () => {
      const result = await api.put(`users/${member.user_id}/email`, { email });
      if (!result.error) {
        toast({ title: "Email saved" });
        onChanged();
      }
      return result;
    });

  const makeLink = () =>
    run(async () => {
      const result = await api.post<{ url: string }>(`users/${member.user_id}/password-link`);
      if (result.data) {
        setLink(result.data.url);
        await navigator.clipboard?.writeText(result.data.url).catch(() => {});
        toast({ title: "Link ready", description: "Send it only to this member. It works once and lasts 3 days." });
      }
      return result;
    });

  return (
    <div className="space-y-3 border-t pt-4">
      {member.email ? (
        <p className="flex items-center gap-2 text-sm">
          <Mail className="h-4 w-4 text-muted-foreground" /> {member.email}
        </p>
      ) : (
        <div className="flex gap-2">
          <Input type="email" aria-label="Member's email" placeholder="Add this member's email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button onClick={saveEmail} disabled={busy || !email}>Save</Button>
        </div>
      )}
      {!member.has_password && <p className="text-sm text-muted-foreground">This member hasn't set a password on the new site yet.</p>}
      {member.email && (
        <Button variant="outline" size="sm" onClick={makeLink} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
          Copy password link
        </Button>
      )}
      {link && <Input readOnly aria-label="Password link" value={link} onFocus={(e) => e.target.select()} />}
    </div>
  );
}
