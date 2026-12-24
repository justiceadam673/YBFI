"use client";

import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronRight, Clapperboard, Download, MapPin, Phone, Search, Shield, ShieldOff, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import MemberSignIn from "@/components/MemberSignIn";
import { AdminPage, CountFilters } from "@/components/site/AdminPage";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { addressOf, birthday, type Details } from "@/lib/details";

interface Member extends Partial<{ [K in keyof Details]: Details[K] | null }> {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  location?: string | null;
  /** When they filled in their details. */
  details_at?: string | null;
  created_at: string;
  email?: string | null;
  is_admin?: boolean;
  media_team?: boolean;
  has_password?: boolean;
}

type Filter = "all" | "details" | "admins" | "media" | "new" | "stuck";

const QUERY_KEY = ["admin-users"];
const WEEK = 7 * 24 * 60 * 60 * 1000;

const nameOf = (member: Member) => member.display_name || "No name yet";
const cannotSignIn = (member: Member) => !member.email || !member.has_password;

const csvCell = (value: string) => {
  // A leading = + - or @ would run as a formula when the file is opened in Excel.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

const downloadCsv = (members: Member[]) => {
  const rows = [
    ["Name", "Full name", "Email", "Phone", "Street", "City", "State", "Country", "Gender", "Birthday", "Church", "Emergency contact", "Emergency phone", "Bio", "Role", "Joined"],
    ...members.map((member) => [
      member.display_name ?? "",
      member.full_name ?? "",
      member.email ?? "",
      member.phone ?? "",
      member.street ?? "",
      member.city ?? member.location ?? "",
      member.state ?? "",
      member.country ?? "",
      member.gender ?? "",
      birthday(member.birth_day, member.birth_month) ?? "",
      member.church ?? "",
      member.emergency_name ?? "",
      member.emergency_phone ?? "",
      member.bio ?? "",
      member.is_admin ? "Admin" : "Member",
      format(new Date(member.created_at), "yyyy-MM-dd"),
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `ybfi-members-${format(new Date(), "yyyy-MM-dd")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const AdminUsers = () => {
  const { user, cornerRole } = useAuth();
  const queryClient = useQueryClient();
  const reducedMotion = useCalmMotion();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [changingRole, setChangingRole] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  // Fixed when the page opens, so the count does not drift while it is being read.
  const [weekAgo] = useState(() => Date.now() - WEEK);

  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => unwrap(api.get<Member[]>("users")),
  });

  const setRole = useMutation({
    mutationFn: (member: Member) =>
      unwrap(api.put(`users/${member.user_id}/role`, { role: member.is_admin ? "user" : "admin" })),
    onSuccess: (_, member) => {
      queryClient.setQueryData<Member[]>(QUERY_KEY, (current) =>
        current?.map((item) => (item.id === member.id ? { ...item, is_admin: !member.is_admin } : item))
      );
      toast.success(member.is_admin ? `${nameOf(member)} is no longer an admin.` : `${nameOf(member)} is now an admin.`);
      setChangingRole(null);
    },
    onError: (error) => toast.error(error.message),
  });

  const setMedia = useMutation({
    mutationFn: (member: Member) => unwrap(api.put(`users/${member.user_id}/media-team`, { member: !member.media_team })),
    onSuccess: (_, member) => {
      queryClient.setQueryData<Member[]>(QUERY_KEY, (current) =>
        current?.map((item) => (item.id === member.id ? { ...item, media_team: !member.media_team } : item))
      );
      toast.success(member.media_team ? `${nameOf(member)} is no longer on the media team.` : `${nameOf(member)} is now on the media team.`);
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteAccount = useMutation({
    mutationFn: (member: Member) => unwrap(api.remove(`users/${member.user_id}`)),
    onSuccess: (_, member) => {
      queryClient.setQueryData<Member[]>(QUERY_KEY, (current) => current?.filter((item) => item.id !== member.id));
      toast.success(`${nameOf(member)}'s account is deleted.`);
      setDeleting(null);
      setOpenId(null);
    },
    onError: (error) => toast.error(error.message),
  });

  const words = search.trim().toLowerCase();
  const found = data.filter(
    (member) =>
      !words ||
      [member.display_name, member.full_name, member.email, member.phone, addressOf(member), member.location, member.church, member.bio].some((value) =>
        value?.toLowerCase().includes(words)
      )
  );
  const lists: Record<Filter, Member[]> = {
    all: found,
    admins: found.filter((member) => member.is_admin),
    media: found.filter((member) => member.media_team),
    new: found.filter((member) => Date.parse(member.created_at) > weekAgo),
    details: found.filter((member) => !member.details_at || !member.avatar_url),
    stuck: found.filter(cannotSignIn),
  };
  const shown = lists[filter];
  const open = data.find((member) => member.id === openId) ?? null;

  return (
    <AdminPage
      title="Members"
      intro="See everyone who has joined, help people sign in, delete accounts and choose who is an admin or on the media team."
      actions={
        <Button
          size="lg"
          className="bg-flame text-flame-foreground hover:bg-flame/85"
          disabled={!shown.length}
          onClick={() => downloadCsv(shown)}
        >
          <Download /> Download this list
        </Button>
      }
    >
      {isPending ? (
        <p className="py-20 text-lg text-muted-foreground">Loading members...</p>
      ) : isError ? (
        <div className="py-20">
          <p className="text-lg">We could not load the members.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CountFilters
            label="Show members"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "Everyone", count: lists.all.length },
              { key: "admins", label: "Admins", count: lists.admins.length },
              { key: "media", label: "Media team", count: lists.media.length },
              { key: "new", label: "New this week", count: lists.new.length },
              { key: "details", label: "Details missing", count: lists.details.length },
              { key: "stuck", label: "Need help signing in", count: lists.stuck.length },
            ]}
          />

          <div className="relative mt-6">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search members"
              placeholder="Search by name, email, phone or place"
              className="pl-12"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          {shown.length === 0 && (
            <p className="py-16 text-2xl font-bold">{words ? "Nobody matches your search here." : "Nobody is in this list."}</p>
          )}
          <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {shown.map((member, index) => (
              <motion.li
                key={member.id}
                initial={reducedMotion ? false : { opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: Math.min(index, 8) * 0.04, ease: [0.16, 1, 0.3, 1] }}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(member.id)}
                  className="group flex h-full w-full items-center gap-4 rounded-3xl bg-card p-4 text-left transition-colors duration-300 hover:bg-secondary focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
                >
                  <PersonPhoto name={nameOf(member)} photo={member.avatar_url} className="h-16 w-16 text-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold leading-tight [overflow-wrap:anywhere]">{nameOf(member)}</span>
                    <span className="mt-1 block truncate text-sm text-muted-foreground">{member.email || "No email yet"}</span>
                    {(member.is_admin || member.media_team || cannotSignIn(member)) && (
                      <span className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                        {member.is_admin && <span className="rounded-full bg-brand px-3 py-1 text-white">Admin</span>}
                        {member.media_team && <span className="rounded-full bg-sky px-3 py-1 text-sky-foreground">Media team</span>}
                        {cannotSignIn(member) && (
                          <span className="rounded-full bg-flame px-3 py-1 text-flame-foreground">
                            {member.email ? "No password yet" : "Needs an email"}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1"
                  />
                </button>
              </motion.li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpenId(null)}>
        <DialogContent>
          {open && (
            <>
              <DialogHeader className="space-y-0">
                <PersonPhoto name={nameOf(open)} photo={open.avatar_url} className="mb-4 h-28 w-28 rounded-3xl text-4xl" />
                <DialogTitle className="text-3xl [overflow-wrap:anywhere]">{nameOf(open)}</DialogTitle>
                <DialogDescription className="pt-1 text-base">
                  {open.is_admin ? "Admin" : "Member"} since {format(new Date(open.created_at), "d MMMM yyyy")}
                </DialogDescription>
              </DialogHeader>
              {open.bio && <p className="[overflow-wrap:anywhere]">{open.bio}</p>}
              {(!open.details_at || !open.avatar_url) && <p className="font-semibold">They have not {open.details_at ? "added their picture" : "filled in their details"} yet. The site asks them the next time they open it.</p>}
              {(open.phone || open.location || addressOf(open)) && (
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  {open.phone && (
                    <a href={`tel:${open.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 underline-offset-4 hover:underline">
                      <Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> {open.phone}
                    </a>
                  )}
                  {(addressOf(open) ?? open.location) && (
                    <span className="flex items-center gap-2 [overflow-wrap:anywhere]">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> {addressOf(open) ?? open.location}
                    </span>
                  )}
                </div>
              )}
              {open.details_at && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 [overflow-wrap:anywhere]">
                  {(
                    [
                      ["Full name", open.full_name],
                      ["Gender", open.gender === "male" ? "Male" : "Female"],
                      ["Birthday", birthday(open.birth_day, open.birth_month)],
                      ["Church", open.church],
                      ["Emergency contact", [open.emergency_name, open.emergency_phone].filter(Boolean).join(", ")],
                    ] as const
                  ).map(([label, value]) => (
                    <Fragment key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-semibold">{value || "Not given"}</dd>
                    </Fragment>
                  ))}
                </dl>
              )}
              <MemberSignIn key={open.user_id} member={open} onChanged={() => refetch()} />
              <Button variant={open.media_team ? "outline" : "secondary"} disabled={setMedia.isPending} onClick={() => setMedia.mutate(open)}>
                <Clapperboard />
                {open.media_team ? "Remove from the media team" : "Add to the media team"}
              </Button>
              {open.user_id !== user?.id && (
                <Button variant={open.is_admin ? "outline" : "secondary"} onClick={() => setChangingRole(open)}>
                  {open.is_admin ? <ShieldOff /> : <Shield />}
                  {open.is_admin ? "Remove as admin" : "Make an admin"}
                </Button>
              )}
              {open.user_id !== user?.id && (!open.is_admin || cornerRole === "super") && (
                <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeleting(open)}>
                  <Trash2 /> Delete this account
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={changingRole !== null}
        destructive={changingRole?.is_admin}
        busy={setRole.isPending}
        title={changingRole ? (changingRole.is_admin ? `Remove ${nameOf(changingRole)} as admin?` : `Make ${nameOf(changingRole)} an admin?`) : ""}
        description={
          changingRole?.is_admin
            ? "They keep their account but can no longer open the admin pages."
            : "They will be able to see everyone's details, approve registrations and change what the site shows."
        }
        confirmLabel={changingRole?.is_admin ? "Remove as admin" : "Make an admin"}
        onConfirm={() => changingRole && setRole.mutate(changingRole)}
        onClose={() => setChangingRole(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        destructive
        busy={deleteAccount.isPending}
        title={deleting ? `Delete ${nameOf(deleting)}'s account?` : ""}
        description="This deletes their details, posts, registrations and everything they recorded, also in Billionaire's Corner. Gifts they told us about are kept. It can't be undone. We email them that it was deleted."
        confirmLabel="Delete for good"
        onConfirm={() => deleting && deleteAccount.mutate(deleting)}
        onClose={() => setDeleting(null)}
      />
    </AdminPage>
  );
};

export default AdminUsers;
