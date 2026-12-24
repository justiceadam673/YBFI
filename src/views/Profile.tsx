"use client";

import { type FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Camera, LogOut } from "lucide-react";
import { toast } from "sonner";
import { ChangePassword } from "@/components/ChangePassword";
import { DeleteAccount } from "@/components/DeleteAccount";
import { DetailsForm } from "@/components/DetailsForm";
import { PageFrame } from "@/components/site/PageFrame";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type Profile as ProfileData, useAuth } from "@/hooks/useAuth";
import { uploadFile } from "@/lib/api";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const ProfileDetails = ({ profile, email }: { profile: ProfileData; email: string }) => {
  const router = useRouter();
  const { isAdmin, updateProfile, signOut } = useAuth();
  const photoInput = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [values, setValues] = useState({
    display_name: profile.display_name ?? "",
    bio: profile.bio ?? "",
  });
  const changed = Object.entries(values).some(([key, value]) => value !== (profile[key as keyof typeof values] ?? ""));
  const name = profile.display_name || "No name yet";

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { error } = await updateProfile(values);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Your profile is saved.");
  };

  const savePhoto = async (file: File) => {
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WEBP picture.");
      return;
    }
    setUploading(true);
    const { data: avatar_url, error: uploadError } = await uploadFile(file, "avatar");
    const { error } = uploadError ? { error: uploadError } : await updateProfile({ avatar_url });
    setUploading(false);
    if (error) toast.error(error.message);
    else toast.success("Your photo is saved.");
  };

  const leave = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="rounded-[2rem] bg-brand p-6 text-white sm:p-10">
        <PersonPhoto
          name={name}
          photo={profile.avatar_url}
          className="aspect-square h-auto w-full max-w-xs rounded-[2rem] bg-flame text-8xl text-flame-foreground"
        />
        <h2 className="mt-6 text-4xl font-black leading-none tracking-tight [overflow-wrap:anywhere] md:text-5xl">{name}</h2>
        <p className="mt-4 [overflow-wrap:anywhere]">{email}</p>
        <p>
          {isAdmin ? "Admin" : "Member"} since {format(new Date(profile.created_at), "MMMM yyyy")}
        </p>
        <input
          ref={photoInput}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="hidden"
          aria-label="Profile photo"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) savePhoto(file);
          }}
        />
        <Button
          className="mt-6 bg-flame text-flame-foreground hover:bg-flame/85"
          disabled={uploading}
          onClick={() => photoInput.current?.click()}
        >
          <Camera /> {uploading ? "Uploading..." : profile.avatar_url ? "Change photo" : "Add a photo"}
        </Button>
      </section>

      <div className="space-y-6">
        <form onSubmit={save} className="space-y-5 rounded-[2rem] bg-card p-6 sm:p-10">
          <h2 className="text-3xl font-extrabold">On the site</h2>
          <div className="space-y-2">
            <Label htmlFor="profile-display_name">Name people see</Label>
            <Input
              id="profile-display_name"
              required
              autoComplete="nickname"
              value={values.display_name}
              onChange={(event) => setValues((current) => ({ ...current, display_name: event.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-bio">About you</Label>
            <Textarea
              id="profile-bio"
              rows={4}
              value={values.bio}
              onChange={(event) => setValues((current) => ({ ...current, bio: event.target.value }))}
            />
          </div>
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={saving || !changed}>
            {saving ? "Saving..." : changed ? "Save changes" : "Everything is saved"}
          </Button>
        </form>
        <section className="space-y-6 rounded-[2rem] bg-card p-6 sm:p-10">
          <div>
            <h2 className="text-3xl font-extrabold">Your details</h2>
            <p className="mt-2 text-muted-foreground">Only our admins can see these, except your birthday. Every member sees the day when it comes, so we can celebrate you.</p>
          </div>
          <DetailsForm profile={profile} email={email} label="Save my details" onSaved={() => toast.success("Your details are saved.")} />
        </section>
        <ChangePassword email={email} />
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={leave}>
            <LogOut /> Sign out
          </Button>
          <DeleteAccount />
        </div>
      </div>
    </div>
  );
};

const Profile = () => {
  const { user, profile } = useAuth();
  return (
    <PageFrame title="Profile" intro="Your photo, details and password." colour="bg-sky text-sky-foreground">
      {user && profile ? (
        <ProfileDetails key={user.id} profile={profile} email={user.email} />
      ) : (
        <p className="text-lg text-muted-foreground">Loading your profile...</p>
      )}
    </PageFrame>
  );
};

export default Profile;
