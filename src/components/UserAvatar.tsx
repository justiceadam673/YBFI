"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Clapperboard, FileText, IdCard, Inbox, LogOut, Megaphone, MessageCircleQuestion, NotebookText, Send, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { usePageTransition } from "@/components/site/PageTransition";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { adminLinks, mediaLink } from "@/lib/navigation";

const adminIcons: Record<string, typeof Users> = {
  "/admin-programs": CalendarPlus,
  "/admin-participants": IdCard,
  "/admin-inbox": Inbox,
  "/admin-qa": MessageCircleQuestion,
  "/admin-announcements": Megaphone,
  "/admin-outreach": Send,
  "/admin-letters": FileText,
  "/admin-manual": NotebookText,
  "/admin-users": Users,
};

const UserAvatar = () => {
  const router = useRouter();
  const goTo = usePageTransition();
  const { user, profile, isAdmin, isMedia, signOut, isLoading } = useAuth();

  if (isLoading) return <div className="h-11 w-11 animate-pulse rounded-full bg-muted" />;
  if (!user) {
    return (
      <Button asChild variant="outline">
        <Link href="/auth">Sign in</Link>
      </Button>
    );
  }

  const name = profile?.display_name || "Member";
  const leave = async () => {
    await signOut();
    router.push("/");
    toast.success("You are signed out.");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Your account"
        className="rounded-full outline-none ring-offset-2 ring-offset-background transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:scale-110 data-[state=open]:ring-4 data-[state=open]:ring-flame"
      >
        <PersonPhoto name={name} photo={profile?.avatar_url} className="h-11 w-11 rounded-full text-sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <div className="menu-item mb-1 rounded-2xl bg-brand p-4 text-white">
          <PersonPhoto name={name} photo={profile?.avatar_url} className="h-16 w-16 bg-flame text-xl text-flame-foreground" />
          <p className="mt-3 text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{name}</p>
          <p className="mt-1 truncate text-sm">{user.email}</p>
        </div>
        <DropdownMenuItem onSelect={() => goTo("/profile", "Profile")}>
          <UserRound className="h-5 w-5" /> Profile
        </DropdownMenuItem>
        {isMedia && (
          <DropdownMenuItem onSelect={() => goTo(mediaLink.path, mediaLink.name)}>
            <Clapperboard className="h-5 w-5" /> {mediaLink.name}
          </DropdownMenuItem>
        )}
        {isAdmin && (
          <>
            <DropdownMenuSeparator />
            {adminLinks.map((link) => {
              const Icon = adminIcons[link.path];
              return (
                <DropdownMenuItem key={link.path} onSelect={() => goTo(link.path, link.name)}>
                  {Icon && <Icon className="h-5 w-5" />} {link.name}
                </DropdownMenuItem>
              );
            })}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={leave} className="text-destructive dark:text-red-400 focus:bg-destructive dark:focus:text-destructive-foreground focus:text-destructive-foreground">
          <LogOut className="h-5 w-5" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserAvatar;
