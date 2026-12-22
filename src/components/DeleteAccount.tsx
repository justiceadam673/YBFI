"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

/** Lets someone delete their own account, after they enter their password. */
export const DeleteAccount = () => {
  const router = useRouter();
  const { refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  const change = (next: boolean) => {
    if (deleting) return;
    setPassword("");
    setOpen(next);
  };

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    setDeleting(true);
    const { error } = await api.remove("me", { password });
    if (error) {
      setDeleting(false);
      toast.error(error.message);
      return;
    }
    toast.success("Your account is deleted.");
    router.replace("/");
    await refresh();
  };

  return (
    <>
      <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => change(true)}>
        <Trash2 /> Delete my account
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-3xl">Delete your account?</DialogTitle>
            <DialogDescription className="text-base">
              This deletes your details, your posts, your programme registrations and tags, and everything you recorded. We keep our list of gifts. It can't be undone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={remove} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="delete-password">Enter your password to confirm</Label>
              <Input id="delete-password" type="password" required maxLength={200} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="destructive" disabled={deleting}>
                {deleting ? "Deleting..." : "Delete for good"}
              </Button>
              <Button type="button" variant="secondary" disabled={deleting} onClick={() => change(false)}>
                Keep my account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
