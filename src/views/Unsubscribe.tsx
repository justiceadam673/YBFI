"use client";

import { useState } from "react";
import { PageFrame } from "@/components/site/PageFrame";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

/** Where the link at the bottom of our emails leads. It asks first, because some mail programs open links by themselves. */
const Unsubscribe = ({ id }: { id: string }) => {
  const [stopped, setStopped] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const change = async (stop: boolean) => {
    setSaving(true);
    const { data, error } = await (stop ? api.post<{ email: string }>(`unsubscribe/${id}`) : api.remove<{ email: string }>(`unsubscribe/${id}`));
    setSaving(false);
    setError(error?.message ?? "");
    if (!data) return;
    setEmail(data.email);
    setStopped(stop);
  };

  return (
    <PageFrame
      title={stopped ? "Emails stopped" : "Stop emails"}
      intro={
        stopped
          ? `We will not send ministry emails to ${email} any more. You still get emails about your own account and registrations.`
          : stopped === false
            ? `You will keep getting ministry emails at ${email}.`
            : "Would you like to stop getting emails from Young Builders Foundation International?"
      }
      colour="bg-ink text-white"
    >
      <div aria-live="polite">
        {error && <p className="mb-6 text-lg font-semibold text-destructive">{error}</p>}
        <Button size="lg" variant={stopped ? "outline" : "default"} disabled={saving} onClick={() => change(!stopped)}>
          {saving ? "Please wait..." : stopped ? "Keep sending me emails" : "Stop these emails"}
        </Button>
      </div>
    </PageFrame>
  );
};

export default Unsubscribe;
