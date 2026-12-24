"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { DeleteAccount } from "@/components/DeleteAccount";
import { DetailsForm } from "@/components/DetailsForm";
import { PageHeading } from "@/components/site/PageHeading";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

/** Shown instead of the members' pages until someone has given their details. It has no menu, because nothing else is open yet. */
const CompleteDetails = () => {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();

  const leave = async () => {
    await signOut();
    router.replace("/");
  };

  return (
    <main className="min-h-svh">
      <PageHeading
        title="Your details"
        intro={
          profile?.gender
            ? "One more thing: please add your picture, so your YBFI family knows you. Your other details are already here."
            : "Please fill this in once, so your YBFI family can reach you and care for you. It takes about a minute."
        }
        className="bg-brand text-white"
      />
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 md:py-16">
        {user && profile ? (
          <div className="rounded-[2rem] bg-card p-6 sm:p-10">
            <DetailsForm
              key={user.id}
              profile={profile}
              email={user.email}
              label="Save and continue"
              withPhoto
              onSaved={() => {
                toast.success("Thank you. Your details are saved.");
                router.replace("/");
              }}
            />
          </div>
        ) : (
          <p className="text-lg text-muted-foreground">Loading your details...</p>
        )}
        <p className="mt-8 text-muted-foreground">
          Only our admins can see these details, except your name, picture and birthday: every member sees them when the day comes, so we can celebrate you. Read our{" "}
          <Link href="/privacy" className="text-primary underline underline-offset-4">privacy policy</Link>.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="outline" onClick={leave}>
            <LogOut /> Sign out
          </Button>
          <DeleteAccount />
        </div>
      </div>
    </main>
  );
};

export default CompleteDetails;
