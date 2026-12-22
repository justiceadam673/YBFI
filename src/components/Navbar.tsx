"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Headphones, HandHeart, House, Menu, X } from "lucide-react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import ThemeToggle from "@/components/ThemeToggle";
import UserAvatar from "@/components/UserAvatar";
import { TransitionLink } from "@/components/site/PageTransition";
import { useAuth } from "@/hooks/useAuth";
import { useSignedIn } from "@/hooks/useSignedIn";
import { coverScale, flamePath } from "@/lib/flame";
import { adminLinks, mainLinks, mediaLink, menuGroups, supportLink, WHATSAPP_GROUP } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const tabIcons = [House, BookOpen, HandHeart, Headphones];

const FullMenu = ({ origin, onClose }: { origin: { x: number; y: number }; onClose: () => void }) => {
  const pathname = usePathname();
  const reducedMotion = useCalmMotion();
  const { isAdmin, isMedia } = useAuth();
  const full = coverScale(window.innerWidth, window.innerHeight);
  const closed = `path("${flamePath(origin.x, origin.y, 0)}")`;
  const open = `path("${flamePath(origin.x, origin.y, full)}")`;
  const groups = menuGroups.map((group) =>
    isMedia && group.title === "Take part" ? { ...group, links: [mediaLink, ...group.links] } : group
  );
  if (isAdmin) groups.push({ title: "Admin", links: adminLinks });

  return (
    <Dialog.Content asChild forceMount aria-describedby={undefined}>
      <motion.div
        className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-brand text-white"
        initial={reducedMotion ? { opacity: 0 } : { clipPath: closed }}
        animate={reducedMotion ? { opacity: 1 } : { clipPath: open }}
        exit={reducedMotion ? { opacity: 0 } : { clipPath: closed }}
        transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}
      >
        <div className="mx-auto flex min-h-full max-w-7xl flex-col px-5 pb-12 pt-5 sm:px-8">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg">Menu</Dialog.Title>
            <Dialog.Close
              className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-flame"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </Dialog.Close>
          </div>

          <nav
            aria-label="All pages"
            className={cn(
              "mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:my-auto",
              isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"
            )}
          >
            {groups.map((group, groupIndex) => (
              <motion.div
                key={group.title}
                initial={reducedMotion ? false : { y: 90, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.22 + groupIndex * 0.07, ease: [0.16, 1, 0.3, 1] }}
              >
                <h2 className="text-base font-medium text-flame">{group.title}</h2>
                <ul className="mt-3">
                  {group.links.map((link) => (
                    <li key={link.path}>
                      <TransitionLink
                        href={link.path}
                        label={link.name}
                        onClick={onClose}
                        aria-current={pathname === link.path ? "page" : undefined}
                        className="block py-1.5 text-3xl font-bold tracking-tight [font-stretch:90%] transition-[font-stretch,color] duration-300 hover:text-flame hover:[font-stretch:118%] focus-visible:text-flame focus-visible:outline-none focus-visible:underline aria-[current=page]:text-flame lg:text-4xl"
                      >
                        {link.name}
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </nav>

          <a
            href={WHATSAPP_GROUP}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-12 self-start rounded-full bg-flame px-6 py-3 font-semibold text-flame-foreground focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Join our WhatsApp group
          </a>
        </div>
      </motion.div>
    </Dialog.Content>
  );
};

const Navbar = ({ signedIn: known }: { signedIn?: boolean }) => {
  const pathname = usePathname();
  const signedIn = useSignedIn(known);
  const { isMedia } = useAuth();
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });

  // Browser back and forward also close the menu.
  useEffect(() => setOpen(false), [pathname]);

  const openFrom = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    setOrigin({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    setOpen(true);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <header className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <TransitionLink href="/" label="Home" className="flex items-center gap-3" aria-label="YBFI home">
            <Image src="/images/ybf-logo.jpeg" alt="" width={80} height={80} className="h-10 w-10 rounded-lg" priority />
            <span className="text-xl font-extrabold [font-stretch:120%]">YBFI</span>
          </TransitionLink>

          {signedIn && (
            <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
              {(isMedia ? [...mainLinks, mediaLink] : mainLinks).map((link) => (
                <TransitionLink
                  key={link.path}
                  href={link.path}
                  label={link.name}
                  aria-current={pathname === link.path ? "page" : undefined}
                  className="relative isolate rounded-full px-4 py-2 font-medium transition-colors hover:bg-secondary aria-[current=page]:text-primary-foreground"
                >
                  {pathname === link.path && (
                    <motion.span layoutId="nav-current" className="absolute inset-0 -z-10 rounded-full bg-primary" />
                  )}
                  {link.name}
                </TransitionLink>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {signedIn ? (
              <>
                <UserAvatar />
                <button
                  type="button"
                  onClick={(event) => openFrom(event.currentTarget)}
                  className="hidden h-11 items-center gap-2 rounded-full bg-foreground px-5 font-medium text-background lg:flex"
                >
                  <Menu className="h-5 w-5" />
                  Menu
                </button>
              </>
            ) : (
              <>
                <TransitionLink href={supportLink.path} label={supportLink.name} className="rounded-full px-3 py-2.5 font-semibold hover:bg-secondary sm:px-5">
                  Give
                </TransitionLink>
                <TransitionLink
                  href="/auth"
                  label="Welcome"
                  className="whitespace-nowrap rounded-full bg-primary px-4 py-2.5 font-semibold text-primary-foreground sm:px-5"
                >
                  Sign in
                </TransitionLink>
              </>
            )}
          </div>
        </div>
      </header>

      {signedIn && (
        <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t bg-background lg:hidden">
          <ul className="grid h-16 grid-cols-5">
            {mainLinks.map((link, index) => {
              const Icon = tabIcons[index];
              const current = pathname === link.path;
              return (
                <li key={link.path}>
                  <TransitionLink
                    href={link.path}
                    label={link.name}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex h-full flex-col items-center justify-center gap-1 text-xs font-medium",
                      current ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    <span className="relative flex h-7 w-12 items-center justify-center">
                      {current && (
                        <motion.span layoutId="tab-current" className="absolute inset-0 rounded-full bg-primary/15" />
                      )}
                      <Icon className="relative h-5 w-5" />
                    </span>
                    {link.name}
                  </TransitionLink>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={(event) => openFrom(event.currentTarget)}
                className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground"
              >
                <span className="flex h-7 items-center">
                  <Menu className="h-5 w-5" />
                </span>
                Menu
              </button>
            </li>
          </ul>
        </nav>
      )}

      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <FullMenu origin={origin} onClose={() => setOpen(false)} />
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
};

export default Navbar;
