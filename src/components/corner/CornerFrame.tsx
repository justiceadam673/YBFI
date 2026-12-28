"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { PageFrame } from "@/components/site/PageFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { useAuth } from "@/hooks/useAuth";
import { useCornerMessages } from "@/hooks/useCornerMessages";
import { cornerLinks, cornerMembersLink, cornerMessagesLink, cornerReportsLink } from "@/lib/navigation";

interface CornerFrameProps {
  title: string;
  intro: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** A page of Billionaire's Corner, with links to its other parts. */
export const CornerFrame = ({ title, intro, actions, children }: CornerFrameProps) => {
  const pathname = usePathname();
  const { cornerRole } = useAuth();
  const unread = useCornerMessages().data?.received.filter((message) => !message.read).length ?? 0;
  const pages = cornerRole ? [...cornerLinks, cornerReportsLink, cornerMembersLink] : cornerLinks;
  const isCurrent = (path: string) => pathname === path || (path !== cornerLinks[0].path && pathname.startsWith(`${path}/`));
  const links = useRef<HTMLElement>(null);
  // On a phone the links don't all fit, so bring the current one into view.
  useEffect(() => {
    const current = links.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (links.current && current) links.current.scrollLeft = current.offsetLeft - links.current.offsetLeft - 20;
  }, [pathname, cornerRole]);
  return (
    <PageFrame title={title} intro={intro} colour="bg-ink text-flame" actions={actions} className="pt-6 md:pt-8">
      <nav ref={links} aria-label="Billionaire's Corner" className="-mx-5 mb-10 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0 md:mb-14">
        <ul className="flex w-max gap-2">
          {pages.map((link) => (
            <li key={link.path}>
              <TransitionLink
                href={link.path}
                label={link.name}
                aria-current={isCurrent(link.path) ? "page" : undefined}
                className="flex min-h-11 items-center rounded-full bg-secondary px-5 font-semibold text-secondary-foreground transition-colors duration-300 aria-[current=page]:bg-brand aria-[current=page]:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {link.name}
                {link === cornerMessagesLink && unread > 0 && (
                  <span className="ml-2 rounded-full bg-flame px-2 text-sm font-bold tabular-nums text-flame-foreground">
                    {unread} <span className="sr-only">new</span>
                  </span>
                )}
              </TransitionLink>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </PageFrame>
  );
};
